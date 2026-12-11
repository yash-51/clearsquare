import {
  previewBounds,
  coveredZoom,
  MIN_PREVIEW_ZOOM,
  PREVIEW_SESSION_MS,
  PREVIEW_CLOCK_SKEW_MS,
  type SatellitePreview,
} from './preview-model';
import { GoogleConnectionError, type createGoogleSessionClient } from './google-session';
import type { createGoogleImageryClient } from './google-imagery';

/** One coverage request at startup. Other zooms obtain credits only when their tiles are displayed. */
export async function prepareSatellitePreview({
  latitude,
  longitude,
  client,
  sessions,
  guard,
  now = Date.now,
}: {
  latitude: number;
  longitude: number;
  client: ReturnType<typeof createGoogleImageryClient>;
  sessions: ReturnType<typeof createGoogleSessionClient>;
  guard: () => Promise<void>;
  now?: () => number;
}): Promise<Omit<SatellitePreview, 'capability'>> {
  const bounds = previewBounds(latitude, longitude);
  // Renew a provider session nearing expiry before granting a full hour to the viewer.
  const viewport = await client.viewport(
    bounds,
    MIN_PREVIEW_ZOOM,
    guard,
    PREVIEW_SESSION_MS + PREVIEW_CLOCK_SKEW_MS,
  );
  const maxZoom = coveredZoom(bounds, viewport.maxZoomRects);
  if (maxZoom === null) throw new GoogleConnectionError('invalid_response');
  const session = await sessions.getSession(PREVIEW_SESSION_MS + PREVIEW_CLOCK_SKEW_MS);
  if (session.tileWidth !== session.tileHeight) throw new GoogleConnectionError('invalid_response');
  return {
    bounds,
    maxZoom,
    center: [longitude, latitude],
    tileSize: session.tileWidth,
    copyright: viewport.copyright,
    expiresAt: Math.min(now() + PREVIEW_SESSION_MS, session.expiresAt - PREVIEW_CLOCK_SKEW_MS),
  };
}
