import { z } from 'zod';

export const requestKinds = ['tiles', 'metadata', 'search'] as const;
export type MapRequestKind = (typeof requestKinds)[number];
export const usageLabels: Record<MapRequestKind, string> = {
  tiles: 'Satellite image tiles',
  metadata: 'Map coverage and credits',
  search: 'Place searches',
};
const categorySchema = z.object({
  used: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
});
export const budgetSchema = z.object({
  enabled: z.boolean(),
  allowed: z.boolean(),
  blocked_by: z.enum(['paused', 'minute', ...requestKinds]).nullable(),
  day_used: z.number().int().nonnegative(),
  unclassified_used: z.number().int().nonnegative(),
  usage: z.object({ tiles: categorySchema, metadata: categorySchema, search: categorySchema }),
  minute_used: z.number().int().nonnegative(),
  minute_limit: z.number().int().positive(),
  checked_at: z.string(),
  resets_at: z.string(),
});
export type PreviewBudget = z.infer<typeof budgetSchema>;
