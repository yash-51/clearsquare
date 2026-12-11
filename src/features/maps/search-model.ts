import { z } from 'zod';
import { focusSchema, type PreviewBudget } from './preview-model';

export const locationQuerySchema = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .transform((s) => s.replace(/\s+/g, ' '));
export type LocationResult = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  attributions: { name: string; url?: string }[];
};
export type LocationSearchState = {
  status: 'idle' | 'success' | 'error';
  query: string;
  message: string;
  source?: 'google' | 'coordinates';
  results: LocationResult[];
  budget?: PreviewBudget;
};
/** Explicit coordinates can be located without sending an address query to Google. */
export function coordinateQuery(query: string) {
  const match = query.match(/^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const parsed = focusSchema.safeParse({ latitude: match[1], longitude: match[2] });
  if (!parsed.success)
    throw new Error('Use latitude from −75 to 75 and longitude from −179.9 to 179.9.');
  return parsed.data;
}
