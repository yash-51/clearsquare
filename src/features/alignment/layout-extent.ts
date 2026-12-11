import type { PreparedLayout } from '@/features/layouts/validation';

/** Drawing extent includes access roads; it is not a surveyed project boundary. */
export function layoutExtent(layout: Pick<PreparedLayout, 'features' | 'plots'>) {
  const points = [...layout.features, ...layout.plots].flatMap((f) => f.ring);
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs);
  const minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const width = maxX - minX,
    height = maxY - minY;
  const longest = Math.max(width, height);
  if (!Number.isFinite(longest) || longest <= 0) throw new Error('This plan has no usable extent.');
  return {
    minX,
    minY,
    width,
    height,
    longest,
    centre: [(minX + maxX) / 2, (minY + maxY) / 2] as [number, number],
  };
}
