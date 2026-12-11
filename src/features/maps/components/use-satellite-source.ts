'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import * as maplibre from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import { loadPreviewAttribution } from '../preview-actions';
import { createSatelliteTransport, type SatelliteTile } from '../tile-transport';
import { MIN_PREVIEW_ZOOM, type SatellitePreview } from '../preview-model';
import { MapRequestError, mapResponseError, type MapRecoveryIssue } from '../map-failure';

maplibre.setWorkerUrl(
  new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString(),
);

/** Stable raster source across layout edits; fetch metadata only for zooms actually displayed. */
export function useSatelliteSource(preview?: SatellitePreview | null) {
  const [protocol] = useState(() => `apexplot-${crypto.randomUUID()}`);
  const [ready, setReady] = useState(false);
  const [copyright, setCopyright] = useState(preview?.copyright ?? '');
  const [issue, setIssue] = useState<MapRecoveryIssue | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const transport = useRef<ReturnType<typeof createSatelliteTransport> | null>(null);
  const retry = useCallback((map: maplibre.Map) => {
    if (!map.getSource('satellite')) return;
    const failed = transport.current?.retryFailedTiles();
    if (failed?.length) map.refreshTiles('satellite', failed);
  }, []);
  const markTileFailed = useCallback((tile: SatelliteTile) => {
    transport.current?.markTileFailed(tile);
  }, []);
  useEffect(() => {
    if (!preview) return;
    let active = true;
    setIssue(null);
    setCopyright(preview.copyright);
    const load = createSatelliteTransport({
      preview,
      loadAttribution: preview.publicId
        ? async (capability, zoom, signal) => {
            const response = await fetch(`/p/${preview.publicId}/map/credits`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ capability, zoom, editionId: preview.editionId }),
              cache: 'no-store',
              credentials: 'same-origin',
              signal,
            });
            if (!response.ok) {
              await response.body?.cancel();
              throw mapResponseError(response);
            }
            const result = await response.json();
            if (typeof result.copyright !== 'string') throw new Error('Invalid credits.');
            return result.copyright;
          }
        : async (capability, zoom) => {
            const result = await loadPreviewAttribution(capability, zoom);
            if (typeof result !== 'string') throw new MapRequestError(result.failure);
            return result;
          },
      onCopyright: (value) => {
        if (active) flushSync(() => setCopyright(value));
      },
      onIssue: (next) => {
        if (active)
          setIssue((previous) =>
            previous?.reason === next?.reason &&
            previous?.retryAt === next?.retryAt &&
            previous?.automatic === next?.automatic
              ? previous
              : next,
          );
      },
    });
    transport.current = load;
    maplibre.addProtocol(protocol, load);
    // A renewed capability needs fresh tiles even when the coverage is unchanged.
    setRetryKey((value) => value + 1);
    setReady(true);
    return () => {
      active = false;
      transport.current = null;
      load.dispose();
      maplibre.removeProtocol(protocol);
    };
  }, [preview, protocol]);
  const style = useMemo((): StyleSpecification => {
    const background = {
      id: 'background',
      type: 'background' as const,
      paint: { 'background-color': '#142028' },
    };
    if (!preview) return { version: 8, sources: {}, layers: [background] };
    return {
      version: 8,
      sources: {
        satellite: {
          type: 'raster',
          tiles: [`${protocol}://tiles/{z}/{x}/{y}?retry=${retryKey}`],
          tileSize: preview.tileSize,
          minzoom: MIN_PREVIEW_ZOOM,
          maxzoom: preview.maxZoom,
          bounds: [
            preview.bounds.west,
            preview.bounds.south,
            preview.bounds.east,
            preview.bounds.north,
          ],
        },
      },
      layers: [
        background,
        {
          id: 'satellite',
          type: 'raster',
          source: 'satellite',
          paint: { 'raster-fade-duration': 0 },
        },
      ],
    };
  }, [preview, protocol, retryKey]);
  return { ready, style, copyright, issue, retry, markTileFailed };
}
