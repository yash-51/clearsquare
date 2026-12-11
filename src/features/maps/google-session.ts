import { z } from 'zod';

// Transport is injected so the provider contract can be tested without credentials or billable calls.
// Only server.ts instantiates this client in the application; never pass a session to a component.
const sessionSchema = z.object({
  session: z.string().min(1).max(4096),
  expiry: z.string().regex(/^\d+$/),
  tileWidth: z.number().int().min(1).max(4096),
  tileHeight: z.number().int().min(1).max(4096),
  imageFormat: z.enum(['png', 'jpeg']),
});

export type GoogleSession = Readonly<{
  token: string;
  expiresAt: number;
  tileWidth: number;
  tileHeight: number;
  imageFormat: 'png' | 'jpeg';
}>;

export type GoogleConnectionFailure = 'denied' | 'quota' | 'unavailable' | 'invalid_response';

export class GoogleConnectionError extends Error {
  constructor(
    readonly code: GoogleConnectionFailure,
    readonly httpStatus?: number,
  ) {
    // Do not include upstream bodies, URLs, session tokens, keys or fetch error causes.
    super(`Google Maps connection failed (${code}).`);
    this.name = 'GoogleConnectionError';
  }
}

export async function readGoogleJson(response: Response, maxBytes = 16384): Promise<unknown> {
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    await response.body?.cancel();
    throw new GoogleConnectionError('invalid_response');
  }
  const reader = response.body?.getReader();
  if (!reader) throw new GoogleConnectionError('invalid_response');
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new GoogleConnectionError('invalid_response');
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error instanceof GoogleConnectionError) throw error;
    throw new GoogleConnectionError('invalid_response');
  } finally {
    reader.releaseLock();
  }
}

/** Process-local session reuse, not persistent imagery caching or a distributed request limiter. */
export function createGoogleSessionClient({
  apiKey,
  fetcher = fetch,
  now = Date.now,
  timeoutMs = 8000,
}: {
  apiKey: string;
  fetcher?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
}) {
  let cached: GoogleSession | undefined;
  let inFlight: Promise<GoogleSession> | undefined;
  const renewalMarginMs = 60_000;

  async function requestSession(): Promise<GoogleSession> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = new URL('https://tile.googleapis.com/v1/createSession');
      url.searchParams.set('key', apiKey);
      const response = await fetcher(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mapType: 'satellite',
          language: 'en-IN',
          region: 'IN',
          layerTypes: ['layerRoadmap'],
          overlay: false,
        }),
        signal: controller.signal,
        cache: 'no-store',
        redirect: 'error',
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new GoogleConnectionError(
          response.status === 429
            ? 'quota'
            : response.status === 400 || response.status === 401 || response.status === 403
              ? 'denied'
              : 'unavailable',
        );
      }
      const parsed = sessionSchema.safeParse(await readGoogleJson(response));
      const expiresAt = parsed.success ? Number(parsed.data.expiry) * 1000 : NaN;
      if (
        !parsed.success ||
        !Number.isSafeInteger(expiresAt) ||
        expiresAt <= now() + renewalMarginMs ||
        expiresAt > 8.64e15
      ) {
        throw new GoogleConnectionError('invalid_response');
      }
      cached = Object.freeze({
        token: parsed.data.session,
        expiresAt,
        tileWidth: parsed.data.tileWidth,
        tileHeight: parsed.data.tileHeight,
        imageFormat: parsed.data.imageFormat,
      });
      return cached;
    } catch (error) {
      if (error instanceof GoogleConnectionError) throw error;
      throw new GoogleConnectionError('unavailable');
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    invalidateSession(token: string) {
      if (cached?.token === token) cached = undefined;
    },
    async getSession(minimumValidityMs = renewalMarginMs): Promise<GoogleSession> {
      const requiredValidity = Math.max(renewalMarginMs, minimumValidityMs);
      if (cached && cached.expiresAt > now() + requiredValidity) return cached;
      if (!inFlight) inFlight = requestSession();
      const pending = inFlight;
      try {
        const session = await pending;
        if (session.expiresAt <= now() + requiredValidity)
          throw new GoogleConnectionError('invalid_response');
        return session;
      } finally {
        if (inFlight === pending) inFlight = undefined;
      }
    },
  };
}
