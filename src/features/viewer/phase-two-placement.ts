import { z } from 'zod';
import { placementTransformSchema } from '@/features/alignment/visual-model';
import type { ViewerData } from './model';

export const crystalCityProjectId = '8b331a75-e4ec-4758-bd6e-1425d68d8341';
const crystalCityRevisionId = 'e9fcb6a5-c761-448c-ba52-117679edb5ba';

export function supportsPhaseTwo(data: Pick<ViewerData, 'project' | 'revision'>) {
  return data.project.id === crystalCityProjectId && data.revision.id === crystalCityRevisionId;
}

export const phaseTwoTransformSchema = placementTransformSchema.extend({
  longitude: z.number().finite().min(73.947).max(73.954),
  latitude: z.number().finite().min(18.449).max(18.456),
  span_metres: z.number().finite().min(40).max(250),
});

export const phaseTwoPlacementSchema = z.object({
  transform: phaseTwoTransformSchema,
  version: z.number().int().positive(),
});

export type PhaseTwoPlacement = z.infer<typeof phaseTwoPlacementSchema>;
