import { z } from 'zod';

export const layoutAssetCatalog = {
  tree: 'Tree',
  gate: 'Entrance gate',
  sign: 'Site sign',
} as const;

export const placedLayoutAssetSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(['tree', 'gate', 'sign']),
  x: z.number().finite().min(-1e7).max(1e7),
  y: z.number().finite().min(-1e7).max(1e7),
  rotation: z.number().finite().min(-180).max(180),
  scale: z.number().finite().min(0.5).max(2),
});
export const layoutDecorationSchema = z.strictObject({
  automaticTrees: z.boolean(),
  placed: z
    .array(placedLayoutAssetSchema)
    .max(60)
    .refine((assets) => new Set(assets.map(({ id }) => id)).size === assets.length),
});

export type PlacedLayoutAsset = z.infer<typeof placedLayoutAssetSchema>;
export type LayoutDecoration = z.infer<typeof layoutDecorationSchema>;
export const defaultLayoutDecoration: LayoutDecoration = { automaticTrees: true, placed: [] };
