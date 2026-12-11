'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import { visualEvidenceSchema, placeLayout } from './visual-model';
import type { AlignmentState } from './actions';

export async function saveVisualPlacement(
  _previous: AlignmentState,
  form: FormData,
): Promise<AlignmentState> {
  const ids = z
    .object({ project: z.uuid(), revision: z.uuid(), key: z.uuid(), expected: z.uuid().nullable() })
    .safeParse({
      project: form.get('project_id'),
      revision: form.get('revision_id'),
      key: form.get('request_key'),
      expected: form.get('expected_draft') || null,
    });
  if (!ids.success)
    return { status: 'error', message: 'Reload the placement editor before saving.' };
  const context = await requireProject(ids.data.project, true);
  if (!context.isPlatformAdmin)
    return { status: 'error', message: 'Only a platform operator can prepare placement.' };
  const revision = await context.supabase
    .from('layout_revisions')
    .select('*')
    .eq('id', ids.data.revision)
    .eq('project_id', context.project.id)
    .maybeSingle();
  if (
    revision.error ||
    !revision.data ||
    !['ready_for_review', 'reviewed'].includes(revision.data.status) ||
    revision.data.validation_report.errors.length
  )
    return { status: 'error', message: 'Choose an available, validated layout revision.' };
  const text = String(form.get('evidence') ?? '');
  if (new TextEncoder().encode(text).length > 16000)
    return { status: 'error', message: 'Placement notes must be under 16 KB.' };
  let evidence;
  try {
    evidence = visualEvidenceSchema.parse(JSON.parse(text));
    placeLayout(revision.data.local_features, evidence.transform);
  } catch {
    return {
      status: 'error',
      message: 'Check the placement, add phase notes and confirm this is an approximate draft.',
    };
  }
  const result = await context.supabase.rpc('save_visual_placement', {
    revision_id: ids.data.revision,
    payload: evidence,
    request_key: ids.data.key,
    expected_draft: ids.data.expected,
  });
  if (result.error)
    return {
      status: 'error',
      message:
        result.error.code === '40001'
          ? 'Another placement draft was saved. Reload and compare it before trying again.'
          : 'Placement could not be saved. Check the source file and placement migration 009.',
    };
  revalidatePath(`/dashboard/projects/${context.project.id}/layout/${ids.data.revision}/alignment`);
  revalidatePath(`/preview/projects/${context.project.id}/${ids.data.revision}`);
  return {
    status: 'success',
    message:
      'Approximate placement saved privately. You can reopen and adjust it; approval and publication remain pending.',
    savedId: result.data,
    requestKey: ids.data.key,
  };
}
