'use server';

import { z } from 'zod';
import { requireAccess } from '@/features/auth/session';
import { phaseTwoPlacementSchema, phaseTwoTransformSchema } from './phase-two-placement';

const saveInput = z.object({
  publicId: z.uuid(),
  editionId: z.uuid(),
  version: z.number().int().nonnegative(),
  transform: phaseTwoTransformSchema,
});

export async function savePhaseTwoPlacement(input: z.infer<typeof saveInput>) {
  const context = await requireAccess();
  if (!context.isPlatformAdmin || process.env.NODE_ENV === 'development')
    return { error: 'Live placement updates require a platform admin on the deployed site.' };
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { error: 'Keep Phase 2 inside the Crystal City map.' };
  const values = parsed.data;
  const result = await context.supabase.rpc('save_phase_two_placement', {
    public_key: values.publicId,
    edition_id: values.editionId,
    expected_version: values.version,
    new_transform: values.transform,
  });
  const placement = phaseTwoPlacementSchema.safeParse(result.data);
  if (!result.error && placement.success) return { placement: placement.data };
  if (result.error?.code === 'PGRST202')
    return {
      error: 'Live placement saving needs the Phase 2 database setup. Your draft is still open.',
    };
  return {
    error:
      result.error?.code === '40001'
        ? 'The live map has changed. Reload before saving.'
        : 'The live placement could not be saved. Your draft is still open.',
  };
}
