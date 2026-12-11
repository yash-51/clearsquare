'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import type { FormState } from '@/features/auth/validation';
import { parseLayout } from './validation';

export async function openPreparedLayout(
  projectId: string,
  sourceId: string,
  _previous: FormState,
  _form: FormData,
): Promise<FormState> {
  if (!z.uuid().safeParse(sourceId).success)
    return { status: 'error', message: 'Choose a valid source plan.' };
  const context = await requireProject(projectId, true);
  if (!context.isPlatformAdmin)
    return { status: 'error', message: 'Only a platform operator can open prepared drafts.' };
  const result = await context.supabase.rpc('open_prepared_layout', {
    target_project: projectId,
    source_id: sourceId,
  });
  if (result.error || !result.data)
    return {
      status: 'error',
      message: result.error?.code === 'P2001'
        ? 'Existing plot identities need review before this draft can be imported.'
        : 'This draft could not be opened. Check the source plan and try again.',
    };
  revalidatePath('/dashboard/projects/' + projectId + '/layout');
  redirect('/dashboard/projects/' + projectId + '/layout/' + result.data);
}
export async function importLayout(_previous: FormState, form: FormData): Promise<FormState> {
  const ids = z.object({ project: z.uuid(), source: z.uuid(), key: z.uuid() }).safeParse({
    project: form.get('project_id'),
    source: form.get('source_file_id'),
    key: form.get('import_key'),
  });
  if (!ids.success)
    return {
      status: 'error',
      message: 'Choose a project source file and reload this import form.',
    };
  const context = await requireProject(ids.data.project, true);
  if (!context.isPlatformAdmin)
    return { status: 'error', message: 'Only a platform operator can import prepared layouts.' };
  let payload;
  try {
    payload = parseLayout(String(form.get('layout_json') ?? ''));
  } catch (error) {
    return {
      status: 'error',
      message: error instanceof Error ? error.message : 'Invalid layout data.',
    };
  }
  const result = await context.supabase.rpc('import_layout', {
    target_project: context.project.id,
    source_file: ids.data.source,
    payload,
    request_key: ids.data.key,
  });
  if (result.error)
    return {
      status: 'error',
      message:
        'Import failed. Check the source file and prepared geometry. No revision was partially saved.',
    };
  revalidatePath(`/dashboard/projects/${context.project.id}/layout`);
  redirect(`/dashboard/projects/${context.project.id}/layout/${result.data}`);
}
export async function reviewLayout(_previous: FormState, form: FormData): Promise<FormState> {
  const values = z
    .object({
      project: z.uuid(),
      revision: z.uuid(),
      decision: z.enum(['approve', 'reject']),
      note: z.string().trim().max(2000),
      confirmed: z.literal('on'),
    })
    .safeParse({
      project: form.get('project_id'),
      revision: form.get('revision_id'),
      decision: form.get('decision'),
      note: form.get('note'),
      confirmed: form.get('confirmed'),
    });
  if (!values.success)
    return {
      status: 'error',
      message: 'Confirm the plan/schedule review and enter a note of up to 2,000 characters.',
    };
  if (values.data.decision === 'reject' && values.data.note.length < 3)
    return { status: 'error', message: 'Explain what needs correction.' };
  const context = await requireProject(values.data.project, true);
  const revision = await context.supabase
    .from('layout_revisions')
    .select('id')
    .eq('id', values.data.revision)
    .eq('project_id', context.project.id)
    .maybeSingle();
  if (revision.error || !revision.data)
    return { status: 'error', message: 'Revision unavailable.' };
  const result = await context.supabase.rpc('review_layout', {
    revision_id: values.data.revision,
    approve: values.data.decision === 'approve',
    note: values.data.note,
  });
  if (result.error)
    return {
      status: 'error',
      message:
        'Review could not be saved. Resolve geometry errors and check whether this revision was already reviewed.',
    };
  revalidatePath(`/dashboard/projects/${context.project.id}/layout`, 'page');
  revalidatePath(`/dashboard/projects/${context.project.id}/layout/${values.data.revision}`);
  return {
    status: 'success',
    message:
      values.data.decision === 'approve'
        ? 'Plan and schedule review recorded. Geographic verification and publication are managed separately.'
        : 'Correction request recorded. An operator can import a new revision.',
  };
}
