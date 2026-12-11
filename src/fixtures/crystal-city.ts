import type { Feature, FeatureCollection, Polygon } from 'geojson';
import geometry from './crystal-city-geometry.json';

export type XY = [number, number];
export type Parcel = {
  id: string;
  label: string;
  area: number;
  polygon: XY[];
  dimensions?: string;
  note?: string;
  kind: 'plot' | 'group';
};
export const project = {
  name: 'Crystal City',
  phase: 'Phase III',
  locality: 'Uruli Dewachi, Pune',
  survey: '255 / Part',
  planDate: '15 September 2026',
  locationUrl: 'https://maps.app.goo.gl/ib73etPeKbLfbnTCA?g_st=ac',
  // User-provided landmark pin. It is NOT a verified project centroid.
  reference: { longitude: 73.95347, latitude: 18.452715 },
  alignmentVerified: false,
};

// Shared PDF vector-stroke centres, in local page points (top-left origin).
// Regenerate with scripts/prepare-crystal-city.py, then review against the PDF.
// Source areas are independent of display geometry; survey alignment is pending.
const sourceAreas: Record<string, number> = {
  '101–105': 10000,
  '106': 3050,
  '107': 2378,
  '112A': 555,
  '119': 2095,
  '120': 2080,
  '133': 2055,
  '134': 3530,
  '135': 1800,
  '136': 1350,
  '137': 1350,
  '138': 1350,
};
for (let n = 108; n <= 118; n++) sourceAreas[String(n)] = 900;
for (let n = 121; n <= 132; n++) sourceAreas[String(n)] = 900;
const dimensionedPlots = new Set([
  128, 129, 130, 131, 132, 125, 124, 123, 122, 121, 114, 115, 116, 117, 118,
]);
function sourceArea(label: string) {
  const area = sourceAreas[label];
  if (area === undefined) throw new Error(`Source area not transcribed for plot ${label}`);
  return area;
}
export const plots: Parcel[] = Object.entries(geometry.plots)
  .map<Parcel>(([label, polygon]) => ({
    id: `cc3-${label}`,
    label,
    area: sourceArea(label),
    ...(dimensionedPlots.has(Number(label)) ? { dimensions: '36′ × 25′' } : {}),
    polygon: polygon as XY[],
    kind: label === '101–105' ? 'group' : 'plot',
    ...(label === '101–105'
      ? {
          note: 'Plots 101–105 share one boundary and a combined 10,000 sq ft area in the supplied plan. Individual divisions are not provided.',
        }
      : label === '112A'
        ? {
            note: 'The well is shown separately beside this parcel.',
          }
        : {}),
  }))
  .sort((a, b) => parseInt(a.label) - parseInt(b.label) || a.label.localeCompare(b.label));
export const roads: { label: string; polygon: XY[]; center: XY; rotation: number }[] = [
  {
    label: '30 FT ACCESS ROAD',
    polygon: geometry.roads[0] as XY[],
    center: [304, 1810],
    rotation: -86,
  },
  { label: '18 FT ROAD', polygon: geometry.roads[1] as XY[], center: [977.2, 1450], rotation: -90 },
  {
    label: '18 FT ROAD',
    polygon: geometry.roads[2] as XY[],
    center: [1519.84, 1450],
    rotation: -90,
  },
  { label: '30 FT ROAD', polygon: geometry.roads[3] as XY[], center: [1090, 2178], rotation: 0 },
];
export const amenity = geometry.amenity as XY[];
export const well: XY[] = Array.from({ length: 48 }, (_, i) => {
  const angle = (i / 48) * Math.PI * 2;
  return [1796.86 + Math.cos(angle) * 73.26, 897.86 + Math.sin(angle) * 73.26];
});
// Display outline only, never a verified phase boundary or import boundary feature.
export const siteOutline = geometry.outline as XY[];
// Local display calibration from the plan's 36-foot edge; the plan says N.T.S.
// This is only a preview transform, not survey georeferencing.
const metresPerPoint = (36 * 0.3048) / 217.08;
export function toLngLat([x, y]: XY): XY {
  const eastM = (x - 1050) * metresPerPoint;
  const northM = (1750 - y) * metresPerPoint;
  return [
    project.reference.longitude +
      eastM / (111320 * Math.cos((project.reference.latitude * Math.PI) / 180)),
    project.reference.latitude + northM / 111320,
  ];
}
export { polygonCentroid as center } from '@/lib/geometry';
export function polygonFeature(
  points: XY[],
  properties: Record<string, unknown>,
): Feature<Polygon> {
  const ring = points.map(toLngLat);
  // GeoJSON outer ring: counter-clockwise, closed.
  const signed = ring.reduce((s, p, i) => {
    const q = ring[(i + 1) % ring.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0);
  if (signed < 0) ring.reverse();
  ring.push([...ring[0]]);
  return { type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [ring] } };
}
export const plotGeoJSON: FeatureCollection<Polygon> = {
  type: 'FeatureCollection',
  features: plots.map((p) => polygonFeature(p.polygon, { id: p.id, label: p.label, area: p.area })),
};
export const roadsGeoJSON: FeatureCollection<Polygon> = {
  type: 'FeatureCollection',
  features: roads.map((p) => polygonFeature(p.polygon, { label: p.label })),
};
export function findPlot(query: string) {
  const q = query
    .trim()
    .replace(/^plot\s*/i, '')
    .toLowerCase();
  return plots.filter(
    (p) =>
      p.label.toLowerCase().includes(q) ||
      (p.kind === 'group' && /^(101|102|103|104|105)$/.test(q)),
  );
}
export function formatArea(area: number) {
  return new Intl.NumberFormat('en-IN').format(area);
}
