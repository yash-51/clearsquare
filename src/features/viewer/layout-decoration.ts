import { z } from 'zod';

export const layoutAssetCatalog = {
  tree: 'Tree',
  gate: 'Entrance gate',
  sign: 'Site sign',
} as const;
export const maxPlacedLayoutAssets = 120;

const layoutPoint = z.tuple([
  z.number().finite().min(-1e7).max(1e7),
  z.number().finite().min(-1e7).max(1e7),
]);

export const roadLabelText = z
  .string()
  .regex(/^\d{1,3}(\.\d{1,2})? (FT|M)$/)
  .refine((text) => Number.parseFloat(text) > 0);

export const roadLabelSchema = z.strictObject({
  id: z.uuid(),
  roadKey: z.string().min(1).max(80),
  text: roadLabelText,
  points: z.tuple([layoutPoint, layoutPoint]).refine(([a, b]) => a[0] !== b[0] || a[1] !== b[1]),
});

export const placedLayoutAssetSchema = z
  .strictObject({
    id: z.uuid(),
    kind: z.enum(['tree', 'gate', 'sign']),
    x: z.number().finite().min(-1e7).max(1e7),
    y: z.number().finite().min(-1e7).max(1e7),
    rotation: z.number().finite().min(-180).max(180),
    scale: z.number().finite().min(0.5).max(2),
    treeRowId: z.uuid().optional(),
  })
  .refine((asset) => !asset.treeRowId || asset.kind === 'tree');
export const layoutDecorationSchema = z.strictObject({
  automaticTrees: z.boolean(),
  roadsideTreeEdits: z
    .record(
      z.string().regex(/^(0|[1-9]\d{0,3})$/),
      z.union([z.literal(0), z.number().finite().min(0.5).max(2)]),
    )
    .refine((edits) => Object.keys(edits).length <= 240)
    .optional(),
  treeDensity: z.enum(['sparse', 'standard', 'dense']).optional(),
  automaticRoadMarkings: z.boolean().optional(),
  roadLabels: z
    .array(roadLabelSchema)
    .max(24)
    .refine((labels) => new Set(labels.map(({ id }) => id)).size === labels.length)
    .optional(),
  roadMarkings: z
    .array(
      z.strictObject({
        id: z.uuid(),
        points: z
          .array(layoutPoint)
          .min(2)
          .max(24)
          .refine((points) =>
            points.slice(1).every(([x, y], i) => x !== points[i][0] || y !== points[i][1]),
          ),
      }),
    )
    .max(24)
    .refine((lines) => new Set(lines.map(({ id }) => id)).size === lines.length)
    .optional(),
  placed: z
    .array(placedLayoutAssetSchema)
    .max(maxPlacedLayoutAssets)
    .refine((assets) => new Set(assets.map(({ id }) => id)).size === assets.length),
});

export type PlacedLayoutAsset = z.infer<typeof placedLayoutAssetSchema>;
export type RoadLabel = z.infer<typeof roadLabelSchema>;
export type LayoutDecoration = z.infer<typeof layoutDecorationSchema>;
export const defaultLayoutDecoration: LayoutDecoration = { automaticTrees: true, placed: [] };
