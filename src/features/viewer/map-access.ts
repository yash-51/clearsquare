import type { PlacementTransform } from '@/features/alignment/visual-model';
import type { PreviewBudget } from '@/features/maps/preview-model';

/** Only the platform admin receives this private, unapproved satellite preview option. */
export type ViewerMapAccess = {
  publicId?: string;
  editionId?: string;
  placement: PlacementTransform;
  budget: PreviewBudget | null;
};
