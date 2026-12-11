import type { FeatureCollection, Polygon } from 'geojson';
import type { Point } from '@/lib/geometry';
import type { ViewerData } from './model';
import { insideRing } from './landscape-geometry';
import { createAmenityVolumes, type AmenitySymbol } from './amenity-volumes';

type ProjectPoint = (point: Point) => Point;
export type AmenityAsset = ViewerData['amenities'][number] & {
  symbol: AmenitySymbol;
  position: Point;
  extent: [Point, Point, Point];
};

function symbolFor(name: string): AmenitySymbol {
  if (/temple|mandir/i.test(name)) return 'temple';
  if (/play|children|kids/i.test(name)) return 'play';
  if (/garden|park|lawn/i.test(name)) return 'garden';
  if (/club|community|hall/i.test(name)) return 'clubhouse';
  return 'facility';
}

function cross(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

/** Reject cells crossing concave boundaries, including thin notches between corners. */
function cellFits(cell: Point[], ring: Point[]) {
  return (
    cell.every((inside) => insideRing(inside, ring)) &&
    !cell.some((a, i) => {
      const b = cell[(i + 1) % cell.length];
      return ring.slice(1).some((d, j) => {
        const c = ring[j];
        return (
          Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])) <=
            Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0])) &&
          Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])) <=
            Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1])) &&
          cross(a, b, c) * cross(a, b, d) <= 0 &&
          cross(c, d, a) * cross(c, d, b) <= 0
        );
      });
    })
  );
}

/** An illustrative arrangement of saved facilities, never geographic facility positions. */
export function createAmenityAssets(
  data: Pick<ViewerData, 'amenities' | 'features' | 'coordinates'>,
  project: ProjectPoint,
  metresPerUnit = 0,
) {
  const shapes: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const volumes: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
  const assets: AmenityAsset[] = [];
  const headers: Record<string, Point> = {};
  const areas = data.features.filter((feature) => feature.kind === 'amenity');
  const facilities = [...data.amenities].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 12);
  if (!areas.length || !facilities.length) return { shapes, volumes, assets, headers };
  const direction = data.coordinates.yAxis === 'down' ? 1 : -1;
  for (const [areaIndex, area] of areas.entries()) {
    const records = facilities.filter((_, index) => index % areas.length === areaIndex);
    if (!records.length) continue;
    const xs = area.ring.map((p) => p[0]),
      ys = area.ring.map((p) => p[1]);
    const left = Math.min(...xs),
      top = direction === 1 ? Math.min(...ys) : Math.max(...ys);
    const width = Math.max(...xs) - left,
      height = Math.max(...ys) - Math.min(...ys);
    if (width <= 0 || height <= 0) continue;
    const at = (u: number, v: number): Point => [left + width * u, top + direction * height * v];
    const header = at(0.5, 0.08);
    if (insideRing(header, area.ring)) headers[area.key] = project(header);
    const columns = Math.max(1, Math.ceil(Math.sqrt((records.length * width) / height)));
    const rows = Math.ceil(records.length / columns);
    let next = 0;
    for (let row = 0; row < rows && next < records.length; row++) {
      for (let column = 0; column < columns && next < records.length; column++) {
        const center = at(
          0.08 + (0.84 * (column + 0.5)) / columns,
          0.23 + (0.69 * (row + 0.5)) / rows,
        );
        const cellWidth = (width * 0.84) / columns,
          cellHeight = (height * 0.69) / rows;
        const radius = Math.min(cellWidth, cellHeight) * 0.4;
        const local = (x: number, y: number): Point => [
          center[0] + x * radius,
          center[1] + y * radius * direction,
        ];
        const cell = [local(-1, -1), local(1, -1), local(1, 1), local(-1, 1)];
        if (!cellFits(cell, area.ring)) continue;
        const record = records[next++],
          symbol = symbolFor(record.name);
        assets.push({
          ...record,
          symbol,
          position: project(center),
          extent: [project(local(-1.2, 0)), project(local(1.2, 0)), project(local(0, 1.3))],
        });
        if (metresPerUnit > 0) {
          const parts = createAmenityVolumes(
            symbol,
            ([x, y]) => project(local(x, y)),
            radius * metresPerUnit,
          );
          for (const part of parts) {
            volumes.features.push({
              ...part,
              properties: { ...part.properties, amenityId: record.id },
            });
          }
        }
        const polygon = (points: Point[], color: string) => {
          shapes.features.push({
            type: 'Feature',
            properties: { amenityId: record.id, color },
            geometry: {
              type: 'Polygon',
              coordinates: [[...points, points[0]].map((p) => project(local(p[0], p[1])))],
            },
          });
        };
        const rect = (x: number, y: number, w: number, h: number, color: string) =>
          polygon(
            [
              [x - w / 2, y - h / 2],
              [x + w / 2, y - h / 2],
              [x + w / 2, y + h / 2],
              [x - w / 2, y + h / 2],
            ],
            color,
          );
        const circle = (x: number, y: number, r: number, color: string) =>
          polygon(
            Array.from({ length: 16 }, (_, i) => [
              x + Math.cos((i * Math.PI) / 8) * r,
              y + Math.sin((i * Math.PI) / 8) * r,
            ]),
            color,
          );
        rect(0.04, 0.08, 1.85, 1.7, '#365142');
        rect(0, 0, 1.85, 1.7, '#e7d9b8');
        if (symbol === 'garden') {
          rect(0, 0, 1.7, 1.55, '#8ec16a');
          rect(0, 0, 0.22, 1.55, '#f7e6bc');
          rect(0, 0, 1.7, 0.2, '#f7e6bc');
          for (const x of [-0.48, 0.48])
            for (const y of [-0.43, 0.43]) {
              circle(x + 0.05, y + 0.06, 0.28, '#436b3c');
              circle(x, y, 0.26, '#5e963f');
              circle(x - 0.05, y - 0.06, 0.17, '#91bd56');
            }
        } else if (symbol === 'play') {
          rect(0, 0, 1.65, 1.5, '#e4b67f');
          circle(-0.38, 0.28, 0.35, '#79bbce');
          rect(0.35, -0.08, 0.15, 1.14, '#42566c');
          rect(0.35, -0.63, 0.72, 0.12, '#42566c');
          for (const x of [0.15, 0.55]) {
            rect(x, -0.27, 0.035, 0.58, '#fff3d4');
            rect(x, 0.05, 0.22, 0.08, '#dc7955');
          }
          rect(-0.4, -0.38, 0.44, 0.4, '#e55d55');
          rect(-0.4, 0.02, 0.21, 0.42, '#f2d36e');
        } else if (symbol === 'temple') {
          rect(0, 0.05, 1.3, 1.32, '#fff0d4');
          rect(0, 0.02, 1.05, 1.12, '#e0a16e');
          rect(0, -0.08, 0.72, 0.83, '#f8d9a0');
          polygon(
            [
              [-0.36, 0.05],
              [0, -0.67],
              [0.36, 0.05],
            ],
            '#d99b48',
          );
          circle(0, -0.38, 0.13, '#ffe6a3');
          rect(0, 0.68, 0.6, 0.16, '#fff1cd');
        } else {
          rect(0.04, 0.07, 1.4, 1.2, '#6b746d');
          rect(0, 0, 1.4, 1.2, symbol === 'clubhouse' ? '#e2b374' : '#a4b7cc');
          polygon(
            [
              [-0.7, -0.6],
              [0, -0.84],
              [0.7, -0.6],
              [0.7, 0],
              [0, 0.22],
              [-0.7, 0],
            ],
            symbol === 'clubhouse' ? '#956249' : '#58718f',
          );
          rect(0, 0.35, 0.23, 0.5, '#4a5c60');
          for (const x of [-0.44, 0.44]) rect(x, 0.27, 0.24, 0.23, '#bde2df');
          rect(0, 0.71, 0.7, 0.17, '#f7e7c7');
        }
      }
    }
  }
  return { shapes, volumes, assets, headers };
}
