import 'server-only';

import { createGoogleSessionClient } from './google-session';
import { createGoogleImageryClient } from './google-imagery';
import { createGooglePlacesClient } from './google-places';
import { signPreviewClaim, verifyPreviewClaim, type PreviewClaim } from './preview-capability';

let configuredKey: string | undefined;
let client: ReturnType<typeof createGoogleSessionClient> | undefined;

export function isGoogleMapsConfigured(): boolean {
  return Boolean(process.env.GOOGLE_MAP_TILES_API_KEY?.trim());
}

export function getGoogleMapsClient() {
  const key = process.env.GOOGLE_MAP_TILES_API_KEY?.trim();
  if (!key) return null;
  if (!client || configuredKey !== key) {
    configuredKey = key;
    client = createGoogleSessionClient({ apiKey: key });
  }
  return client;
}

export function getGoogleImageryClient() {
  const sessions = getGoogleMapsClient();
  const key = process.env.GOOGLE_MAP_TILES_API_KEY?.trim();
  return sessions && key ? createGoogleImageryClient({ apiKey: key, sessions }) : null;
}
export function getGooglePlacesClient() {
  const key =
    process.env.GOOGLE_PLACES_API_KEY?.trim() || process.env.GOOGLE_MAP_TILES_API_KEY?.trim();
  return key ? createGooglePlacesClient({ apiKey: key }) : null;
}
export function createPreviewCapability(claim: PreviewClaim) {
  const key = process.env.GOOGLE_MAP_TILES_API_KEY?.trim();
  if (!key) throw new Error('Map configuration is unavailable.');
  return signPreviewClaim(claim, key);
}
export function readPreviewCapability(token: string, userId: string) {
  const key = process.env.GOOGLE_MAP_TILES_API_KEY?.trim();
  return key ? verifyPreviewClaim(token, userId, key) : null;
}
