import 'server-only';

import { z } from 'zod';
import { requireProject } from '@/features/projects/access';
import { polygonArea } from '@/lib/geometry';
import { layoutExtent } from '@/features/alignment/layout-extent';
import { layoutDecorationSchema, type LayoutDecoration } from './layout-decoration';
import { roadMarkingFits } from './layout-linework';
import { markingInsideRoad } from './road-decoration';

export async function saveLayoutDecoration(
  projectId: string,
  revisionId: string,
  expectedVersion: string | null,
  decoration: LayoutDecoration,
  signal: AbortSignal,
): Promise<{ version: string } | { error: string; status?: 409 }> {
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
    .abortSignal(signal)
    .maybeSingle();
  if (revision.error || !revision.data) return { error: 'Could not load this layout revision.' };
  const roads = revision.data.local_features.features.filter(({ kind }) => kind === 'road');
  const roadRings = roads.map(({ ring }) => ring);
  if (input.data.decoration.roadMarkings?.some(({ points }) => !roadMarkingFits(points, roadRings)))
    return {
      error: 'Keep each marking inside one road. Use separate markings for different roads.',
    };
  if (
    input.data.decoration.roadLabels?.some(
      ({ roadKey, points }) =>
        !roads.some(({ key, ring }) => key === roadKey && markingInsideRoad(points, ring)),
    )
  )
    return { error: 'Keep each road label inside the road it belongs to.' };
  const { minX, minY, width, height, longest } = layoutExtent(revision.data.local_features);
  const margin = longest * 0.15;
  const outside = ([x, y]: [number, number]) =>
    x < minX - margin ||
    x > minX + width + margin ||
    y < minY - margin ||
    y > minY + height + margin;
  if (input.data.decoration.placed.some(({ x, y }) => outside([x, y])))
    return { error: 'Place assets on or near the layout.' };
  if (
    input.data.decoration.grassAreas?.some(({ ring }) => !polygonArea(ring) || ring.some(outside))
  )
    return { error: 'Draw each grass area on or near the layout.' };

  const result = await context.supabase
    .rpc('save_layout_decoration', {
      target_project: context.project.id,
      target_revision: input.data.revisionId,
      expected_version: input.data.expectedVersion,
      layout_decoration: input.data.decoration,
    })
    .retry(false)
    .abortSignal(signal);
  if (signal.aborted || result.error?.code === '57014')
    return { error: 'The save timed out. Your draft is still in this tab. Try saving again.' };
  if (result.error?.code === 'PT409' || result.error?.code === '40001') {
    // A retry can follow a completed save whose response never reached the browser.
    const latest = await context.supabase
      .from('layout_decorations')
      .select('version,decoration')
      .eq('revision_id', revisionId)
      .retry(false)
      .abortSignal(signal)
      .maybeSingle();
    const existing = layoutDecorationSchema.safeParse(latest.data?.decoration);
    if (
      latest.data &&
      existing.success &&
      JSON.stringify(existing.data) === JSON.stringify(input.data.decoration)
    )
      return { version: latest.data.version };
    return { status: 409, error: 'This layout has a newer saved version. Your draft was kept in this tab.' };
  }
  if (
    result.error?.code === 'PGRST202' ||
    (result.error?.code === '22023' &&
      ['Invalid asset layout', 'Invalid placed asset', 'Too many placed assets'].includes(
        result.error.message,
      ))
  )
    return {
      error:
        'The current Supabase asset migration is required to save these edits. Your draft was kept in this tab.',
    };
  if (result.error?.code === '22023' && result.error.message === 'Invalid grass area')
    return { error: 'Grass outlines must enclose an area and cannot cross themselves.' };
  if (result.error || !result.data)
    return { error: 'Could not save the asset layout. Your draft is still in this tab.' };
  return { version: result.data };
}
