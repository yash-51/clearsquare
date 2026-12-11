import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import {
  boundsSchema,
  MIN_PREVIEW_ZOOM,
  MAX_PREVIEW_ZOOM,
  MAX_PREVIEW_SPAN_DEGREES,
  PREVIEW_SESSION_MS,
  PREVIEW_CLOCK_SKEW_MS,
} from './preview-model';

const claimSchema = z.object({
  userId: z.uuid(),
  bounds: boundsSchema,
  maxZoom: z.number().int().min(MIN_PREVIEW_ZOOM).max(MAX_PREVIEW_ZOOM),
  expiresAt: z.number().int().positive(),
});
export type PreviewClaim = z.infer<typeof claimSchema>;
const sign = (payload: string, key: string) =>
  createHmac('sha256', key).update('apexplot:private-map-preview:v1:').update(payload).digest();

/** A short-lived, user-bound geographic allowance. This is NOT a Google session token. */
export function signPreviewClaim(claim: PreviewClaim, key: string) {
  const payload = Buffer.from(JSON.stringify(claimSchema.parse(claim))).toString('base64url');
  return `${payload}.${sign(payload, key).toString('base64url')}`;
}
export function verifyPreviewClaim(
  token: string,
  userId: string,
  key: string,
  now = Date.now(),
): PreviewClaim | null {
  if (token.length > 2048) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p))) return null;
  try {
    const actual = Buffer.from(parts[1], 'base64url'),
      expected = sign(parts[0], key);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const result = claimSchema.safeParse(JSON.parse(Buffer.from(parts[0], 'base64url').toString()));
    if (
      !result.success ||
      result.data.userId !== userId ||
      result.data.expiresAt <= now ||
      result.data.expiresAt > now + PREVIEW_SESSION_MS + PREVIEW_CLOCK_SKEW_MS
    )
      return null;
    const b = result.data.bounds;
    if (b.east - b.west > MAX_PREVIEW_SPAN_DEGREES || b.north - b.south > MAX_PREVIEW_SPAN_DEGREES)
      return null;
    return result.data;
  } catch {
    return null;
  }
}
