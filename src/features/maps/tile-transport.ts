import { MIN_PREVIEW_ZOOM, isAllowedTile, type SatellitePreview } from './preview-model';
import { createInFlightRequests } from './in-flight';
import { mapResponseError, type MapRecoveryIssue } from './map-failure';
import { createMapRequestQueue } from './map-request-queue';

export type SatelliteTile = { z: number; x: number; y: number };

/** One active map owns its credits, concurrent requests and cancellation. No disk/result tile cache. */
export function createSatelliteTransport({
  preview,
  loadAttribution,
  onCopyright,
  fetcher = fetch,
  now = Date.now,
  onIssue = () => {},
}: {
  preview: SatellitePreview;
  loadAttribution: (capability: string, zoom: number, signal?: AbortSignal) => Promise<string>;
  onCopyright: (copyright: string) => void;
  fetcher?: typeof fetch;
  now?: () => number;
  onIssue?: (issue: MapRecoveryIssue | null) => void;
}) {
  const credits = new Map<number, Promise<string>>([
    [MIN_PREVIEW_ZOOM, Promise.resolve(preview.copyright)],
  ]);
  const displayed = new Set([preview.copyright]);
  const requestTile = createInFlightRequests<ArrayBuffer>();
  const queue = createMapRequestQueue({ now, onIssue });
  const failedCredits = new Set<number>();
  const failedTiles = new Map<string, SatelliteTile>();
  function requireLiveView(signal: AbortSignal) {
    signal.throwIfAborted();
    if (preview.expiresAt <= now()) throw new Error('Satellite viewing session expired.');
  }
  async function ensureCredits(zoom: number) {
    let pending = credits.get(zoom);
    if (!pending) {
      pending = queue
        .run(async (signal) => {
          requireLiveView(signal);
          return loadAttribution(preview.capability, zoom, signal);
        })
        .then((copyright) => {
          queue.signal.throwIfAborted();
          displayed.add(copyright);
          onCopyright([...displayed].join(' · '));
          return copyright;
        })
        .catch((error: unknown) => {
          if (!queue.signal.aborted) failedCredits.add(zoom);
          throw error;
        });
      credits.set(zoom, pending);
      // A minute-limit retry is shared by this zoom. Other failures wait for explicit Retry.
    }
    return pending;
  }
  const load = async ({ url }: { url: string }, controller: AbortController) => {
    requireLiveView(controller.signal);
    const match = new URL(url).pathname.match(/^\/(\d{1,2})\/(\d{1,8})\/(\d{1,8})$/);
    if (!match) throw new Error('Invalid tile request.');
    const [z, x, y] = match.slice(1).map(Number);
    if (!isAllowedTile(preview.bounds, preview.maxZoom, z, x, y))
      throw new Error('Tile outside this viewing session.');
    const key = `${z}/${x}/${y}`;
    try {
      await ensureCredits(z);
      controller.signal.throwIfAborted();
      const data = await requestTile(key, controller.signal, (signal) =>
        queue.run(async (requestSignal) => {
          requireLiveView(requestSignal);
          const response = await fetcher(
            preview.publicId
              ? `/p/${preview.publicId}/map/tiles/${z}/${x}/${y}?edition=${preview.editionId}&allowance=${encodeURIComponent(preview.capability)}`
              : `/dashboard/maps/tiles/${z}/${x}/${y}?allowance=${encodeURIComponent(preview.capability)}`,
            {
              signal: requestSignal,
              cache: 'no-store',
              credentials: 'same-origin',
              redirect: 'error',
            },
          );
          if (!response.ok) {
            await response.body?.cancel();
            throw mapResponseError(response);
          }
          return response.arrayBuffer();
        }, signal),
      );
      failedTiles.delete(key);
      return { data };
    } catch (error) {
      if (!controller.signal.aborted && !queue.signal.aborted && preview.expiresAt > now())
        failedTiles.set(key, { z, x, y });
      throw error;
    }
  };
  return Object.assign(load, {
    markTileFailed(tile: SatelliteTile) {
      failedTiles.set(`${tile.z}/${tile.x}/${tile.y}`, tile);
    },
    retryFailedTiles() {
      const tiles = [...failedTiles.values()];
      for (const zoom of failedCredits) credits.delete(zoom);
      failedCredits.clear();
      failedTiles.clear();
      queue.clearFailure();
      return tiles;
    },
    dispose() {
      queue.dispose();
    },
  });
}
