'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import { alignmentEvidenceSchema, fitAlignment } from './model';

export type AlignmentState = {
  status: 'idle' | 'success' | 'error';
  message: string;
  savedId?: string;
  requestKey?: string;
};
export async function saveAlignment(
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
    return { status: 'error', message: 'Reload this alignment form before saving.' };
  const context = await requireProject(ids.data.project, true);
  if (!context.isPlatformAdmin)
    return { status: 'error', message: 'Only a platform operator can prepare alignment.' };
  const revision = await context.supabase
    .from('layout_revisions')
    .select('*')
    .eq('id', ids.data.revision)
    .eq('project_id', context.project.id)
    .maybeSingle();
  if (
    revision.error ||
    !revision.data ||
    !['ready_for_review', 'reviewed'].includes(revision.data.status)
  )
    return { status: 'error', message: 'Choose an available, validated layout revision.' };
  const text = String(form.get('evidence') ?? '');
  if (new TextEncoder().encode(text).length > 16000)
    return { status: 'error', message: 'Use alignment evidence under 16 KB.' };
  let evidence;
  try {
    evidence = alignmentEvidenceSchema.parse(JSON.parse(text));
  } catch {
    return {
      status: 'error',
      message: 'Choose four plan corners and complete the independent-coordinate evidence.',
    };
  }
  try {
    fitAlignment(revision.data.local_features, evidence);
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Check the control points.',
    };
  }
  const result = await context.supabase.rpc('save_alignment_draft', {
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
          ? 'Another alignment draft was saved. Reload and compare it before trying again.'
          : 'Draft could not be saved. Check the source file and alignment migration 008.',
    };
  revalidatePath(`/dashboard/projects/${context.project.id}/layout/${ids.data.revision}/alignment`);
  return {
    status: 'success',
    message:
      'Alignment evidence saved as a private draft. Geographic approval and publication remain pending.',
    savedId: result.data,
    requestKey: ids.data.key,
  };
}
