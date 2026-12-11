import type { FeatureCollection, Polygon } from 'geojson';
import type { Point } from '@/lib/geometry';
import { insideRing } from './landscape-geometry';
import type { PreparedLayout } from '@/features/layouts/validation';

/** Garden paving and seating are illustrative, never advertised as confirmed facilities. */
export function createAmenityGardens(
  features: PreparedLayout['features'],
  project: (p: Point) => Point,
) {
  const result: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  for (const feature of features.filter((f) => f.kind === 'amenity')) {
    const xs = feature.ring.map((p) => p[0]),
      ys = feature.ring.map((p) => p[1]);
    const x = Math.min(...xs),
      y = Math.min(...ys),
      w = Math.max(...xs) - x,
      h = Math.max(...ys) - y;
    const add = (cx: number, cy: number, width: number, height: number, color: string) => {
      const ring: Point[] = [
        [cx - width / 2, cy - height / 2],
        [cx + width / 2, cy - height / 2],
        [cx + width / 2, cy + height / 2],
        [cx - width / 2, cy + height / 2],
        [cx - width / 2, cy - height / 2],
      ];
      // Every edge is sampled as well: concave sites must not paint a bridge outside the area.
      if (
        !ring.every((p, i) =>
          Array.from({ length: 9 }, (_, j) => {
            const b = ring[(i + 1) % ring.length];
            return insideRing(
              [p[0] + ((b[0] - p[0]) * j) / 8, p[1] + ((b[1] - p[1]) * j) / 8],
              feature.ring,
            );
          }).every(Boolean),
        )
      )
        return;
      result.features.push({
        type: 'Feature',
        properties: { color, opacity: 1 },
        geometry: { type: 'Polygon', coordinates: [ring.map(project)] },
      });
    };
    const size = Math.min(w, h);
    for (let i = 0; i < 28; i++) {
      const t = i / 27;
      add(
        x + w * (0.5 + Math.sin(t * Math.PI * 2) * 0.12),
        y + h * (0.1 + t * 0.8),
        size * 0.16,
        h / 26,
        '#e4d5b5',
      );
    }
    for (const t of [0.3, 0.69]) {
      const cx = x + w * 0.73,
        cy = y + h * t;
      add(cx + size * 0.025, cy + size * 0.03, size * 0.19, size * 0.12, '#53694b');
      add(cx, cy, size * 0.18, size * 0.07, '#ac7949');
      for (const k of [-1, 0, 1])
        add(cx, cy + k * size * 0.022, size * 0.18, size * 0.009, '#e2b979');
    }
  }
  return result;
}
