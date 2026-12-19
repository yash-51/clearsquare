import type { FeatureCollection, LineString } from 'geojson';
import geometry from '@/fixtures/crystal-city-geometry.json';
import type { Point } from '@/lib/geometry';
import type { ViewerData } from './model';
import { usesShivShrustiTrees } from './shivshrusti-landscaping';
import { shivShrustiGrassOutline } from './shivshrusti-approach';
import { insideRing } from './landscape-geometry';
import { addTree, canopy, createTreeArtwork } from './tree-artwork';

/** The curated PDF outline applies only while every source parcel still matches. */
export function matchesCrystalCity(data: ViewerData) {
  const source = Object.entries(geometry.plots);
  return (
    data.coordinates.yAxis === 'down' &&
    data.plots.length === source.length &&
    source.every(([label, points]) => {
      const plot = data.plots.find((p) => p.label === label);
      return (
        plot &&
        points.every(([x, y]) => plot.ring.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.001)) &&
        plot.ring.length <= points.length + 1 &&
        plot.ring.every((p) => points.some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < 0.001))
      );
    })
  );
}

/** Illustrative outline/landscaping from supplied plan coordinates, never imagery tracing. */
export function createSitePresentation(
  data: ViewerData,
  project: (p: Point) => Point,
  metresPerUnit = 0,
) {
  const crystal = matchesCrystalCity(data);
  const broadleaf = usesShivShrustiTrees(data);
  const supplied = data.features.find((f) => f.kind === 'boundary')?.ring;
  const ring: Point[] = (supplied ?? (crystal ? geometry.outline : [])).map(([x, y]) => [x, y]);
  const outline: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] };
  const planting = createTreeArtwork();
  if (!ring.length) return { outline, ...planting };
  if (ring.at(-1)?.[0] !== ring[0][0] || ring.at(-1)?.[1] !== ring[0][1]) ring.push([...ring[0]]);
  for (const path of shivShrustiGrassOutline(data, ring)) {
    outline.features.push({
      type: 'Feature',
      properties: { approximate: true },
      geometry: { type: 'LineString', coordinates: path.map(project) },
    });
  }
  const span = Math.max(...ring.map((p) => p[1])) - Math.min(...ring.map((p) => p[1]));
  const radius = span * (crystal ? 0.024 : 0.018);
  const perimeter = ring.slice(1).map((b, i) => Math.hypot(b[0] - ring[i][0], b[1] - ring[i][1]));
  const length = perimeter.reduce((a, b) => a + b, 0);
  // Sample by distance, independent of how finely the PDF stroke was segmented.
  for (let d = radius * 2, count = 0; d < length && count < 100; d += radius * 3.6, count++) {
    let remaining = d,
      edge = 0;
    while (edge < perimeter.length - 1 && remaining > perimeter[edge])
      remaining -= perimeter[edge++];
    const a = ring[edge],
      b = ring[edge + 1],
      size = perimeter[edge];
    if (!size) continue;
    const point: Point = [
      a[0] + ((b[0] - a[0]) * remaining) / size,
      a[1] + ((b[1] - a[1]) * remaining) / size,
    ];
    let normal: Point = [-(b[1] - a[1]) / size, (b[0] - a[0]) / size];
    if (insideRing([point[0] + normal[0] * radius, point[1] + normal[1] * radius], ring))
      normal = [-normal[0], -normal[1]];
    const center: Point = [
      point[0] + normal[0] * radius * 1.8,
      point[1] + normal[1] * radius * 1.8,
    ];
    const crownRadius = radius * (broadleaf ? 1.32 : 1);
    const crown = canopy(center, crownRadius, count);
    // Preserve road approaches and keep all decorative crowns outside the parcel envelope.
    if (
      crown.some(
        (p) =>
          insideRing(p, ring) ||
          data.features.some((f) => f.kind === 'road' && insideRing(p, f.ring)),
      )
    )
      continue;
    addTree(
      planting,
      center,
      crownRadius * (0.86 + (count % 4) * 0.065),
      count,
      project,
      metresPerUnit,
      undefined,
      broadleaf ? 'broadleaf' : 'standard',
    );
  }
  return { outline, ...planting };
}
