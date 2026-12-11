import { plots, roads, amenity, project } from '@/fixtures/crystal-city';
import type { PreparedLayout } from './validation';
function close(ring: [number, number][]) {
  return [...ring.map((p) => [...p] as [number, number]), [...ring[0]] as [number, number]];
}
/** Existing PDF-derived display fixture only. No assumed survey boundary or geographic transform. */
export function crystalCityImport(): PreparedLayout {
  return {
    format: 'apexplot-layout-v1',
    coordinates: 'local',
    unit: 'pdf_points',
    y_axis: 'down',
    title: `${project.name} — ${project.phase}`,
    notes:
      'Shared PDF vector-stroke centre geometry (corrected trace). Source plan marked N.T.S. Phase extent, geographic alignment and grouped plots require developer review. No verified site boundary is supplied.',
    plots: plots.map((p) => ({
      key: p.id.replace(/[^A-Za-z0-9_.-]/g, '-'),
      label: p.label,
      kind: p.kind,
      source_area: p.area,
      area_unit: 'sq_ft',
      aliases: p.kind === 'group' ? ['101', '102', '103', '104', '105'] : [],
      note: p.note ?? '',
      ring: close(p.polygon),
    })),
    features: [
      ...roads.map((r, i) => ({
        key: `road-${i + 1}`,
        label: r.label,
        kind: 'road' as const,
        ring: close(r.polygon),
      })),
      {
        key: 'amenity-space',
        label: 'Amenity space (status unconfirmed)',
        kind: 'amenity',
        ring: close(amenity),
      },
    ],
  };
}
