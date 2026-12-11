'use server';

import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAccess } from '@/features/auth/session';
import { canManageOrganisation } from '@/features/auth/access';
import type { FormState } from '@/features/auth/validation';
import { parseProjectForm } from './validation';

export async function saveProject(_previous: FormState, form: FormData): Promise<FormState> {
  const context = await requireAccess();
  const content = parseProjectForm(form);
  if (!content.success) return { status: 'error', message: content.error.issues[0].message };
  const idValue = form.get('project_id');
  let projectId: string;
  if (idValue) {
    const id = z.uuid().safeParse(idValue);
    const version = z.iso.datetime({ offset: true }).safeParse(form.get('updated_at'));
    if (!id.success || !version.success)
      return { status: 'error', message: 'Reload this project before saving.' };
    const existing = await context.supabase
      .from('projects')
      .select('organisation_id')
      .eq('id', id.data)
      .maybeSingle();
    if (
      existing.error ||
      !existing.data ||
      !canManageOrganisation(context, existing.data.organisation_id)
    )
      return { status: 'error', message: 'You do not have permission to edit this project.' };
    const saved = await context.supabase
      .from('projects')
      .update(content.data)
      .eq('id', id.data)
      .eq('updated_at', version.data)
      .select('id')
      .maybeSingle();
    if (saved.error)
      return { status: 'error', message: 'The project could not be saved. Please try again.' };
    if (!saved.data)
      return {
        status: 'error',
        message:
          'This project changed since you opened it. Reload to review the latest details before saving.',
      };
    projectId = saved.data.id;
  } else {
    const org = z.uuid().safeParse(form.get('organisation_id'));
    if (!org.success || !canManageOrganisation(context, org.data))
      return { status: 'error', message: 'Choose a workspace you can manage.' };
    const saved = await context.supabase
      .from('projects')
      .insert({ ...content.data, organisation_id: org.data })
      .select('id')
      .single();
    if (saved.error || !saved.data)
      return { status: 'error', message: 'The project could not be created. Please try again.' };
    projectId = saved.data.id;
  }
  revalidatePath('/dashboard/projects');
  revalidatePath(`/dashboard/projects/${projectId}`);
  redirect(`/dashboard/projects/${projectId}`);
}
