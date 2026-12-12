'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import { layoutExtent } from '@/features/alignment/layout-extent';
import { layoutDecorationSchema, type LayoutDecoration } from './layout-decoration';
import { roadMarkingFits } from './layout-linework';

export async function saveLayoutDecoration(
  projectId: string,
  revisionId: string,
  expectedVersion: string | null,
  decoration: LayoutDecoration,
): Promise<{ version: string } | { error: string }> {
  const input = z
    .object({
      revisionId: z.uuid(),
      expectedVersion: z.uuid().nullable(),
      decoration: layoutDecorationSchema,
    })
    .safeParse({ revisionId, expectedVersion, decoration });
  if (!input.success) return { error: 'Check the asset positions and try again.' };
  const context = await requireProject(projectId, true);
  if (!context.isPlatformAdmin) return { error: 'Only platform admins can adjust the layout.' };
  const revision = await context.supabase
    .from('layout_revisions')
    .select('local_features')
    .eq('project_id', context.project.id)
    .eq('id', revisionId)
    .maybeSingle();
  if (revision.error || !revision.data) return { error: 'Could not load this layout revision.' };
  const roads = revision.data.local_features.features
    .filter(({ kind }) => kind === 'road')
    .map(({ ring }) => ring);
  if (input.data.decoration.roadMarkings?.some(({ points }) => !roadMarkingFits(points, roads)))
    return { error: 'Keep each marking inside one road. Use separate markings for different roads.' };
  const { minX, minY, width, height, longest } = layoutExtent(revision.data.local_features);
  const margin = longest * 0.15;
  if (
    input.data.decoration.placed.some(
      ({ x, y }) =>
        x < minX - margin ||
        x > minX + width + margin ||
        y < minY - margin ||
        y > minY + height + margin,
    )
  )
    return { error: 'Place assets on or near the layout.' };

  const result = await context.supabase.rpc('save_layout_decoration', {
    target_project: context.project.id,
    target_revision: input.data.revisionId,
    expected_version: input.data.expectedVersion,
    layout_decoration: input.data.decoration,
  });
  if (result.error || !result.data)
    return {
      error:
        result.error?.code === '40001'
          ? 'Someone saved new asset edits. Reload the buyer map before saving again.'
          : 'Could not save the asset layout. Make sure the asset library migration is applied.',
    };
  revalidatePath(`/preview/projects/${projectId}/${revisionId}`);
  return { version: result.data };
}
