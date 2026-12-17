import { z } from 'zod';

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
