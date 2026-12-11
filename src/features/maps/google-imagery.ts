import { z } from 'zod';
import {
  GoogleConnectionError,
  readGoogleJson,
  type createGoogleSessionClient,
} from './google-session';
import { boundsSchema, MIN_PREVIEW_ZOOM, MAX_PREVIEW_ZOOM, type Bounds } from './preview-model';

type Sessions = ReturnType<typeof createGoogleSessionClient>;
const viewportSchema = z.object({
  copyright: z.string().trim().min(1).max(16000),
  maxZoomRects: z
    .array(boundsSchema.and(z.object({ maxZoom: z.number().int().min(0).max(30) })))
    .min(1)
    .max(1000),
});
type Guard = () => Promise<void>;

async function readTile(response: Response) {
  const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (!['image/png', 'image/jpeg'].includes(contentType ?? '')) {
    await response.body?.cancel();
    throw new GoogleConnectionError('invalid_response');
  }
  const reader = response.body?.getReader();
  if (!reader) throw new GoogleConnectionError('invalid_response');
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.length;
      if (length > 2 * 1024 * 1024) {
        await reader.cancel();
        throw new GoogleConnectionError('invalid_response');
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = Buffer.concat(chunks);
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if ((contentType === 'image/png' && !png) || (contentType === 'image/jpeg' && !jpeg)) {
    throw new GoogleConnectionError('invalid_response');
  }
  // Private/no-store is stricter than upstream caching permissions. Never persist imagery.
  return { bytes, contentType: contentType! };
}

export function createGoogleImageryClient({
  apiKey,
  sessions,
  fetcher = fetch,
  timeoutMs = 8000,
}: {
  apiKey: string;
  sessions: Sessions;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}) {
  async function request<T>(
    path: string,
    parameters: Record<string, string>,
    guard: Guard,
    decode: (r: Response) => Promise<T>,
    signal?: AbortSignal,
    minimumSessionValidityMs?: number,
  ): Promise<T> {
    for (let attempt = 0; attempt < 2; attempt++) {
      // Every outbound tile/viewport attempt reserves a persistent slot, including one retry.
      signal?.throwIfAborted();
      await guard();
      signal?.throwIfAborted();
      const session = await sessions.getSession(minimumSessionValidityMs);
      signal?.throwIfAborted();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const url = new URL(path, 'https://tile.googleapis.com');
        for (const [k, v] of Object.entries({ ...parameters, key: apiKey, session: session.token }))
          url.searchParams.set(k, v);
        const response = await fetcher(url, {
          signal: signal ? AbortSignal.any([controller.signal, signal]) : controller.signal,
          cache: 'no-store',
          redirect: 'error',
        });
        if (response.status === 400 && attempt === 0) {
          await response.body?.cancel();
          sessions.invalidateSession(session.token);
          continue;
        }
        if (!response.ok) {
          await response.body?.cancel();
          throw new GoogleConnectionError(
            response.status === 429
              ? 'quota'
              : [400, 401, 403].includes(response.status)
                ? 'denied'
                : 'unavailable',
            response.status,
          );
        }
        return await decode(response);
      } catch (error) {
        if (error instanceof GoogleConnectionError) throw error;
        throw new GoogleConnectionError('unavailable');
      } finally {
        clearTimeout(timer);
      }
    }
    throw new GoogleConnectionError('unavailable');
  }
  return {
    async viewport(bounds: Bounds, zoom: number, guard: Guard, minimumSessionValidityMs?: number) {
      if (!Number.isInteger(zoom) || zoom < MIN_PREVIEW_ZOOM || zoom > MAX_PREVIEW_ZOOM)
        throw new GoogleConnectionError('invalid_response');
      const parsed = boundsSchema.parse(bounds);
      return request(
        '/tile/v1/viewport',
        Object.fromEntries([
          ...Object.entries(parsed).map(([k, v]) => [k, String(v)]),
          ['zoom', String(zoom)],
        ]),
        guard,
        async (response) => {
          const result = viewportSchema.safeParse(await readGoogleJson(response, 262144));
          if (!result.success) throw new GoogleConnectionError('invalid_response');
          return result.data;
        },
        undefined,
        minimumSessionValidityMs,
      );
    },
    tile(z: number, x: number, y: number, guard: Guard, signal?: AbortSignal) {
      if (
        ![z, x, y].every(Number.isSafeInteger) ||
        z < 0 ||
        z > 22 ||
        x < 0 ||
        y < 0 ||
        x >= 2 ** z ||
        y >= 2 ** z
      ) {
        throw new GoogleConnectionError('invalid_response');
      }
      return request(`/v1/2dtiles/${z}/${x}/${y}`, {}, guard, readTile, signal);
    },
  };
}
