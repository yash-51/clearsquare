import { z } from 'zod';
import { relatedBuyerProjectSchema } from '@/features/viewer/related-project';
import { layoutSchema } from '@/features/layouts/validation';
import {
  edgeMeasurementsSchema,
  validEdgeMeasurements,
} from '@/features/layouts/edge-measurements';
import { plotDimensionsSchema } from '@/features/layouts/dimensions';
import { placementTransformSchema } from '@/features/alignment/visual-model';
import { layoutDecorationSchema } from '@/features/viewer/layout-decoration';
const phone = z.string().max(30);
export const publicSnapshotSchema = z.object({
  publicId: z.uuid(),
  publicationId: z.uuid(),
  publishedAt: z.iso.datetime({ offset: true }),
  showPrices: z.boolean(),
  placement: placementTransformSchema.nullable(),
  data: z.object({
    relatedProject: relatedBuyerProjectSchema.nullable().optional(),
    buyerVisibility: z
      .object({
        status: z.boolean(),
        enquiries: z.boolean(),
        about: z.boolean().optional(),
        introAnimation: z.boolean().optional(),
        mapDisabledForTesting: z.boolean().optional(),
      })
      .optional(),
    // Decorations are optional presentation data. An unreadable asset must not hide the buyer map.
    layoutDecoration: layoutDecorationSchema.strip().optional().catch(undefined),
    project: z.object({
      id: z.uuid(),
      name: z.string(),
      description: z.string(),
      location_label: z.string(),
      contact_name: z.string(),
      contact_phone: phone,
      contact_email: z.string(),
      whatsapp_phone: phone,
      area_unit: z.enum(['sq_ft', 'sq_yd', 'sq_m']),
      accent_color: z.string(),
      perspective_enabled: z.boolean(),
      highlights: z.array(z.string()),
      directionsUrl: z.string().nullable(),
    }),
    revision: z.object({
      id: z.uuid(),
      number: z.number().int(),
      status: z.enum(['ready_for_review', 'reviewed']),
      alignment: z.literal('pending'),
    }),
    coordinates: z.object({ unit: layoutSchema.shape.unit, yAxis: layoutSchema.shape.y_axis }),
    features: layoutSchema.shape.features,
    plots: z
      .array(
        z
          .object({
            id: z.uuid(),
            label: z.string(),
            aliases: z.array(z.string()),
            kind: z.enum(['plot', 'group']),
            ring: z.array(z.tuple([z.number(), z.number()])),
            sourceArea: z.number().nullable(),
            sourceUnit: z.enum(['sq_ft', 'sq_yd', 'sq_m']),
            sourceDimensions: plotDimensionsSchema.optional(),
            edgeMeasurements: edgeMeasurementsSchema.optional(),
            note: z.literal(''),
            status: z.literal('unknown'),
          })
          .refine(
            (plot) =>
              !plot.edgeMeasurements || validEdgeMeasurements(plot.edgeMeasurements, plot.ring),
            { path: ['edgeMeasurements'] },
          ),
      )
      .min(1)
      .max(500),
    amenities: z.array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        description: z.string(),
        status: z.enum(['existing', 'proposed', 'unconfirmed', 'under_construction']),
      }),
    ),
    nearby: z.array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        description: z.string(),
        category: z.enum(['education', 'healthcare', 'transport', 'shopping', 'food', 'other']),
        latitude: z.number().nullable(),
        longitude: z.number().nullable(),
        distance_value: z.number().nullable(),
        distance_unit: z.enum(['km', 'm']).nullable(),
        distance_basis: z.enum(['road', 'straight_line', 'developer_estimate']).nullable(),
      }),
    ),
    assets: z.array(
      z.object({
        id: z.uuid(),
        kind: z.enum(['photo', 'document']),
        caption: z.string(),
        original_name: z.string(),
        mime_type: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
      }),
    ),
  }),
});
export type PublicSnapshot = z.infer<typeof publicSnapshotSchema>;
export type Publication = {
  id: string;
  project_id: string;
  organisation_id: string;
  revision_id: string;
  request_key: string;
  created_by: string;
  created_at: string;
  snapshot: Pick<PublicSnapshot, 'data' | 'placement' | 'showPrices'>;
};
export type PublicationState = {
  project_id: string;
  organisation_id: string;
  publication_id: string | null;
  version: number;
  updated_at: string;
};
export const publicationInput = z.object({
  project_id: z.uuid(),
  revision_id: z.uuid(),
  version: z.coerce.number().int().min(0),
  request_key: z.uuid(),
  acknowledged: z.literal('on'),
  include_location: z.string().optional(),
  include_content: z.string().optional(),
  include_assets: z.string().optional(),
});
