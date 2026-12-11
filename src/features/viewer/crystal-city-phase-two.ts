import type { FeatureCollection, Polygon } from 'geojson';
import { createLayoutProjection, type PlacementTransform } from '@/features/alignment/visual-model';
import { layoutExtent } from '@/features/alignment/layout-extent';
import { polygonCentroid, type Point } from '@/lib/geometry';
import plan from '@/fixtures/crystal-city-phase-two.json';
import { phaseTwoRoadArtwork } from './phase-two-road-artwork';
import { addTree } from './tree-artwork';

// Placement saved by the owner after reviewing the satellite image.
export const defaultPhaseTwoPlacement: PlacementTransform = {
  longitude: 73.9509440065469,
  latitude: 18.45255999867136,
  rotation: -0.8,
  span_metres: 128.5,
};

export function createPhaseTwoLayout(placement: PlacementTransform, landscaping = true) {
  const plots = plan.plots.map(({ label, ring }) => ({
    key: label,
    label,
    kind: 'plot' as const,
    ring: ring as Point[],
    aliases: [],
    source_area: null,
    area_unit: 'sq_ft' as const,
    note: '',
  }));
  const roads = plan.roads.map(({ label, ring }, index) => ({
    key: `phase-two-road-${index + 1}`,
    label,
    kind: 'road' as const,
    ring: ring as Point[],
  }));
  const layout = { plots, features: roads, y_axis: 'down' as const };
  const project = createLayoutProjection(layout, placement);
  const unitsPerMetre = layoutExtent(layout).longest / placement.span_metres;
  const roadDetails = phaseTwoRoadArtwork(roads, project, unitsPerMetre, landscaping);
  if (landscaping) {
    // The back edge runs from the north-west corner of plot 1 to the north-east corner of plot 26.
    const west = plots[0].ring.reduce((north, point) => (point[1] < north[1] ? point : north));
    const east = plots[25].ring.reduce((right, point) => (point[0] > right[0] ? point : right));
    for (let index = 0; index < 14; index++) {
      const fraction = 0.04 + index * 0.069;
      const radius = [2.3, 2.65, 1.1, 2.15, 2.5][index % 5] * unitsPerMetre;
      const setback = (1.25 + (index % 3) * 0.55) * unitsPerMetre;
      const centre: Point = [
        west[0] + (east[0] - west[0]) * fraction,
        west[1] + (east[1] - west[1]) * fraction - radius - setback,
      ];
      addTree(roadDetails.artwork, centre, radius, index + 30, project, 1 / unitsPerMetre);
    }
  }
  const polygons = (items: { label: string; ring: Point[] }[]): FeatureCollection<Polygon> => ({
    type: 'FeatureCollection',
    features: items.map(({ label, ring }) => ({
      type: 'Feature',
      properties: { label },
      geometry: { type: 'Polygon', coordinates: [ring.map(project)] },
    })),
  });
  return {
    status: 'sold' as const,
    plots: polygons(plots),
    roads: polygons(roads),
    labels: plots.map(({ label, ring }) => {
      const [x, y] = polygonCentroid(ring);
      const xs = ring.map(([px]) => px);
      const ys = ring.map(([, py]) => py);
      return {
        label,
        position: project([x, y]),
        widthPoint: project([x + (Math.max(...xs) - Math.min(...xs)) / 2, y]),
        heightPoint: project([x, y + (Math.max(...ys) - Math.min(...ys)) / 2]),
      };
    }),
    ...roadDetails,
    phaseLabel: project([1798, 610]),
  };
}

export const crystalCityPhaseTwo = createPhaseTwoLayout(defaultPhaseTwoPlacement);
