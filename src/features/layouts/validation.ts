import { z } from 'zod';
const key = z
  .string()
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/,
    'Use a stable key containing letters, digits, dots, underscores or hyphens.',
  );
const xy = z.tuple([
  z.number().finite().min(-1e7).max(1e7),
  z.number().finite().min(-1e7).max(1e7),
]);
const ring = z
  .array(xy)
  .min(4)
  .max(1001)
  .refine(
    (v) => v[0][0] === v.at(-1)?.[0] && v[0][1] === v.at(-1)?.[1],
    'Close each ring by repeating its first point.',
  );
export const edgeMeasurementsSchema = z
  .array(
    z.object({
      from: z.number().int().min(0).max(999),
      to: z.number().int().min(0).max(999),
      measure: z
        .string()
        .trim()
        .min(1)
        .max(18)
        .regex(/^[0-9][0-9 .,′″'"a-zA-Z-]*$/),
    }),
  )
  .min(1)
  .max(16);

export type EdgeMeasurement = z.infer<typeof edgeMeasurementsSchema>[number];

export function validEdgeMeasurements(edges: EdgeMeasurement[], points: [number, number][]) {
  const vertexCount = points.length - 1;
  const used = new Set<number>();
  for (const { from, to } of edges) {
    if (from >= vertexCount || to >= vertexCount || from === to) return false;
    if (points[from][0] === points[to][0] && points[from][1] === points[to][1]) return false;
    for (let edge = from; edge !== to; edge = (edge + 1) % vertexCount) {
      if (used.has(edge)) return false;
      used.add(edge);
    }
  }
  return true;
}

const plot = z
  .object({
    key,
    label: z.string().trim().min(1).max(80),
    kind: z.enum(['plot', 'group']),
    source_area: z.number().finite().positive().max(1e12).nullable(),
    area_unit: z.enum(['sq_ft', 'sq_yd', 'sq_m']),
    aliases: z.array(z.string().trim().min(1).max(80)).max(20),
    note: z.string().max(1000),
    ring,
    edge_measurements: edgeMeasurementsSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.edge_measurements && !validEdgeMeasurements(value.edge_measurements, value.ring)) {
      ctx.addIssue({
        code: 'custom',
        path: ['edge_measurements'],
        message: 'Use distinct, non-overlapping boundary spans with valid vertex indices.',
      });
    }
  });
const feature = z.object({
  key,
  label: z.string().trim().min(1).max(80),
  kind: z.enum(['road', 'amenity', 'boundary']),
  ring,
});
export const layoutSchema = z
  .object({
    format: z.literal('apexplot-layout-v1'),
    coordinates: z.literal('local'),
    unit: z.enum(['pdf_points', 'metres', 'feet']),
    y_axis: z.enum(['up', 'down']),
    title: z.string().trim().min(2).max(160),
    notes: z.string().max(4000),
    plots: z.array(plot).min(1).max(500),
    features: z.array(feature).max(100),
  })
  .superRefine((v, ctx) => {
    for (const [field, items] of [
      ['plots', v.plots],
      ['features', v.features],
    ] as const) {
      if (new Set(items.map((p) => p.key)).size !== items.length)
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: 'Duplicate feature keys are not allowed.',
        });
    }
    if (new Set(v.plots.map((p) => p.label.toLowerCase())).size !== v.plots.length)
      ctx.addIssue({
        code: 'custom',
        path: ['plots'],
        message: 'Duplicate plot labels are not allowed.',
      });
    if (v.features.filter((f) => f.kind === 'boundary').length > 1)
      ctx.addIssue({ code: 'custom', message: 'Use at most one project boundary.' });
    if ([...v.plots, ...v.features].reduce((sum, p) => sum + p.ring.length, 0) > 20000)
      ctx.addIssue({ code: 'custom', message: 'Use no more than 20,000 vertices per layout.' });
  });
export type PreparedLayout = z.infer<typeof layoutSchema>;
export type LayoutReport = {
  errors: string[];
  warnings: string[];
  plot_count: number;
  vertex_count: number;
  validator: string;
};
export function parseLayout(text: string) {
  if (new TextEncoder().encode(text).length > 750000)
    throw new Error('Prepared layout JSON must be under 750 KB.');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Choose valid prepared layout JSON.');
  }
  const parsed = layoutSchema.safeParse(value);
  if (!parsed.success)
    throw new Error(
      parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .slice(0, 4)
        .join(' '),
    );
  return parsed.data;
}
