import type {
  Amenity,
  LayoutRevision,
  NearbyPlace,
  PlotGeometry,
  PlotInventory,
  PlotPrice,
  Project,
  ProjectFile,
} from '@/lib/supabase/database.types';
import { priceText } from '@/features/inventory/pricing-model';
import type { Point } from '@/lib/geometry';
import {
  edgeMeasurementsSchema,
  validEdgeMeasurements,
  type EdgeMeasurement,
} from '@/features/layouts/edge-measurements';
import type { PreparedLayout } from '@/features/layouts/validation';
import type { LayoutDecoration } from './layout-decoration';

export type AreaUnit = Project['area_unit'];
export type DisplayAreaUnit = AreaUnit | 'are';
export type ViewerPlot = {
  id: string;
  label: string;
  aliases: string[];
  kind: 'plot' | 'group';
  ring: Point[];
  sourceArea: number | null;
  sourceUnit: AreaUnit;
  sourceDimensions?: string;
  edgeMeasurements?: EdgeMeasurement[];
  note: string;
  status: import('@/features/inventory/model').InventoryStatus;
  askingPrice?: string;
  inventoryUpdatedAt?: string | null;
  priceUpdatedAt?: string | null;
};
export type ViewerAsset = Pick<
  ProjectFile,
  'id' | 'kind' | 'caption' | 'original_name' | 'mime_type'
>;
import type { RelatedBuyerProject } from './related-project';

export type ViewerData = {
  relatedProject?: RelatedBuyerProject | null;
  buyerVisibility?: {
    status: boolean;
    enquiries: boolean;
    about?: boolean;
    introAnimation?: boolean;
    mapDisabledForTesting?: boolean;
  };
  layoutDecoration?: LayoutDecoration;
  publication?: { publicId: string; editionId: string };
  sampleInventory?: boolean;
  inventoryCheckedAt?: string;
  project: Pick<
    Project,
    | 'id'
    | 'name'
    | 'description'
    | 'location_label'
    | 'contact_name'
    | 'contact_phone'
    | 'contact_email'
    | 'whatsapp_phone'
    | 'area_unit'
    | 'accent_color'
    | 'perspective_enabled'
  > & { highlights: string[]; directionsUrl: string | null };
  revision: {
    id: string;
    number: number;
    status: 'ready_for_review' | 'reviewed';
    alignment: 'pending';
  };
  plots: ViewerPlot[];
  features: PreparedLayout['features'];
  coordinates: { unit: PreparedLayout['unit']; yAxis: PreparedLayout['y_axis'] };
  amenities: Pick<Amenity, 'id' | 'name' | 'description' | 'status'>[];
  nearby: Pick<
    NearbyPlace,
    | 'id'
    | 'name'
    | 'description'
    | 'category'
    | 'latitude'
    | 'longitude'
    | 'distance_value'
    | 'distance_unit'
    | 'distance_basis'
  >[];
  assets: ViewerAsset[];
};

function readEdgeMeasurements(layout: PreparedLayout, plot: PlotGeometry) {
  const source = layout.plots.find((item) => item.label.trim() === plot.label);
  if (!source || JSON.stringify(source.ring) !== JSON.stringify(plot.local_geometry)) return;
  const parsed = edgeMeasurementsSchema.safeParse(source.edge_measurements);
  if (parsed.success && validEdgeMeasurements(parsed.data, plot.local_geometry)) return parsed.data;
}

/** Explicit boundary between private workspace rows and the presentation component. */
export function buildViewerData(
  project: Project,
  revision: LayoutRevision,
  plots: PlotGeometry[],
  amenities: Amenity[],
  nearby: NearbyPlace[],
  files: ProjectFile[],
  inventory: PlotInventory[] = [],
  prices: PlotPrice[] = [],
): ViewerData {
  if (
    revision.project_id !== project.id ||
    revision.organisation_id !== project.organisation_id ||
    !['ready_for_review', 'reviewed'].includes(revision.status) ||
    revision.validation_report.errors.length ||
    plots.length !== revision.validation_report.plot_count ||
    plots.some(
      (p) =>
        p.project_id !== project.id ||
        p.organisation_id !== project.organisation_id ||
        p.layout_revision_id !== revision.id,
    )
  ) {
    throw new Error('This revision is not ready for the viewer.');
  }
  const belongs = (row: { project_id: string; organisation_id: string }) =>
    row.project_id === project.id && row.organisation_id === project.organisation_id;
  const inventoryByPlot = new Map(inventory.filter(belongs).map((row) => [row.plot_id, row]));
  const pricesByPlot = new Map(prices.filter(belongs).map((row) => [row.plot_id, row]));
  return {
    inventoryCheckedAt: new Date().toISOString(),
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      location_label: project.location_label,
      contact_name: project.contact_name,
      contact_phone: project.contact_phone,
      contact_email: project.contact_email,
      whatsapp_phone: project.whatsapp_phone,
      area_unit: project.area_unit,
      accent_color: project.accent_color,
      perspective_enabled: project.perspective_enabled,
      highlights: project.highlights
        .split('\n')
        .map((v) => v.trim())
        .filter(Boolean),
      directionsUrl:
        project.entrance_latitude !== null && project.entrance_longitude !== null
          ? `https://www.google.com/maps/dir/?api=1&destination=${project.entrance_latitude},${project.entrance_longitude}`
          : null,
    },
    revision: {
      id: revision.id,
      number: revision.revision_number,
      status: revision.status as 'ready_for_review' | 'reviewed',
      alignment: 'pending',
    },
    coordinates: { unit: revision.local_features.unit, yAxis: revision.local_features.y_axis },
    features: revision.local_features.features,
    plots: [...plots]
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
      .map((p) => ({
        id: p.plot_id,
        label: p.label,
        aliases: p.aliases,
        kind: p.kind,
        ring: p.local_geometry,
        sourceArea: p.source_area,
        sourceUnit: p.area_unit,
        sourceDimensions: p.source_dimensions || undefined,
        edgeMeasurements: readEdgeMeasurements(revision.local_features, p),
        note: p.note,
        status: inventoryByPlot.get(p.plot_id)?.status ?? 'unknown',
        askingPrice: priceText(project.show_prices ? pricesByPlot.get(p.plot_id) : undefined),
        priceUpdatedAt: project.show_prices
          ? (pricesByPlot.get(p.plot_id)?.updated_at ?? null)
          : null,
        inventoryUpdatedAt: inventoryByPlot.get(p.plot_id)?.updated_at ?? null,
      })),
    amenities: amenities
      .filter((a) => belongs(a) && a.is_active)
      .map(({ id, name, description, status }) => ({ id, name, description, status })),
    nearby: nearby
      .filter((a) => belongs(a) && a.is_active)
      .map(
        ({
          id,
          name,
          description,
          category,
          latitude,
          longitude,
          distance_value,
          distance_unit,
          distance_basis,
        }) => ({
          id,
          name,
          description,
          category,
          latitude,
          longitude,
          distance_value,
          distance_unit,
          distance_basis,
        }),
      ),
    assets: files
      .filter(
        (f) =>
          belongs(f) &&
          f.kind !== 'source' &&
          f.upload_status === 'ready' &&
          !f.archived_at &&
          f.publish_requested,
      )
      .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id))
      .map(({ id, kind, caption, original_name, mime_type }) => ({
        id,
        kind,
        caption,
        original_name,
        mime_type,
      })),
  };
}
const squareMetres: Record<DisplayAreaUnit, number> = {
  sq_ft: 0.09290304,
  sq_yd: 0.83612736,
  sq_m: 1,
  are: 100,
};
export const areaLabels: Record<DisplayAreaUnit, string> = {
  sq_ft: 'sq ft',
  sq_yd: 'sq yd',
  sq_m: 'm²',
  are: 'R',
};
export function areaIn(plot: ViewerPlot, unit: DisplayAreaUnit) {
  if (plot.sourceArea === null) return null;
  if (plot.sourceUnit === unit) return plot.sourceArea;
  return Number(
    ((plot.sourceArea * squareMetres[plot.sourceUnit]) / squareMetres[unit]).toPrecision(14),
  );
}
export function areaText(plot: ViewerPlot, unit: DisplayAreaUnit) {
  const value = areaIn(plot, unit);
  return value === null
    ? 'Area not supplied'
    : `${new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: unit === 'are' ? 2 : 0,
        maximumFractionDigits: 2,
      }).format(value)} ${areaLabels[unit]}`;
}
export function validAreaRange(min: string, max: string) {
  return (
    [min, max].every((v) => !v || (Number.isFinite(Number(v)) && Number(v) >= 0)) &&
    (!min || !max || Number(min) <= Number(max))
  );
}
export function matchingPlots(
  plots: ViewerPlot[],
  query: string,
  min: string,
  max: string,
  savedOnly: boolean,
  saved: string[],
  unit: DisplayAreaUnit,
  statuses: import('@/features/inventory/model').InventoryStatus[] = [],
) {
  if (!validAreaRange(min, max)) return [];
  const q = query
    .trim()
    .replace(/^plot\s*/i, '')
    .toLowerCase();
  return plots.filter((p) => {
    const area = areaIn(p, unit);
    return (
      (p.label.toLowerCase().includes(q) || p.aliases.some((a) => a.toLowerCase() === q)) &&
      (!min || (area !== null && area >= Number(min))) &&
      (!max || (area !== null && area <= Number(max))) &&
      (!savedOnly || saved.includes(p.id)) &&
      (!statuses.length || statuses.includes(p.status))
    );
  });
}
export function contactLinks(data: ViewerData, plot: ViewerPlot | null) {
  const whatsappNumber = data.project.whatsapp_phone.replace(/\D/g, '');
  const context = plot
    ? `I'm interested in plot ${plot.label} at ${data.project.name}. Plot reference: ${plot.id}.`
    : `I'm interested in ${data.project.name}.`;
  const whatsappMessage = plot
    ? `Hi, I'm interested in Plot ${plot.label} at ${data.project.name}. Could you share the details?`
    : `Hi, I'm interested in ${data.project.name}. Could you share the available plots and pricing?`;
  return {
    phone: data.project.contact_phone
      ? `tel:${data.project.contact_phone.replace(/[^+\d]/g, '')}`
      : null,
    whatsapp: /^[1-9]\d{6,14}$/.test(whatsappNumber)
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`${whatsappMessage}\n\nSource: ClearSquare buyer map`)}`
      : null,
    email: data.project.contact_email
      ? `mailto:${encodeURIComponent(data.project.contact_email)}?subject=${encodeURIComponent(plot ? `${data.project.name} · Plot ${plot.label}` : data.project.name)}&body=${encodeURIComponent(context)}`
      : null,
  };
}

export function siteGoogleMapsUrl(
  directionsUrl: ViewerData['project']['directionsUrl'],
  placement?: { latitude: number; longitude: number },
) {
  return placement
    ? `https://www.google.com/maps/search/?api=1&query=${placement.latitude},${placement.longitude}`
    : directionsUrl;
}
