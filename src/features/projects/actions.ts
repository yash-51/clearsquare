'use server';

import { z } from 'zod';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAccess } from '@/features/auth/session';
import { canManageOrganisation } from '@/features/auth/access';
import type { FormState } from '@/features/auth/validation';
import { parseProjectForm } from './validation';

export async function saveProjectControls(
  projectId: string,
  expectedUpdatedAt: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const { supabase, isPlatformAdmin } = await requireAccess();
  if (!isPlatformAdmin)
    return { status: 'error', message: 'Only platform admins can save project controls.' };
  if (
    !z.uuid().safeParse(projectId).success ||
    !z.iso.datetime({ offset: true }).safeParse(expectedUpdatedAt).success
  )
    return { status: 'error', message: 'Reload this project before saving.' };

  const { data: publicId, error } = await supabase.rpc('save_project_controls', {
    target_project: projectId,
    expected_updated_at: expectedUpdatedAt,
    buyer_show_status: form.get('buyer_show_status') === 'on',
    buyer_show_enquiries: form.get('buyer_show_enquiries') === 'on',
    buyer_show_about: form.get('buyer_show_about') === 'on',
    buyer_show_intro_animation: form.get('buyer_show_intro_animation') === 'on',
    map_disabled_for_testing: form.get('map_disabled_for_testing') === 'on',
  });
  if (error)
    return { status: 'error', message: 'Could not save project controls. Please try again.' };
  if (!publicId) return { status: 'error', message: 'This project changed. Reload before saving.' };

  revalidatePath(`/dashboard/projects/${projectId}`, 'layout');
  revalidatePath(`/p/${publicId}`);
  redirect(`/dashboard/projects/${projectId}/controls?saved=1`);
}

export async function saveBuyerRelatedProject(
  projectId: string,
  expectedUpdatedAt: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const { supabase, isPlatformAdmin } = await requireAccess();
  if (!isPlatformAdmin)
    return { status: 'error', message: 'Only platform admins can save a featured project.' };

  const input = z.object({
    projectId: z.uuid(),
    expectedUpdatedAt: z.iso.datetime({ offset: true }),
    relatedProject: z.uuid().nullable(),
    developerName: z.string().trim().max(100),
  }).safeParse({
    projectId,
    expectedUpdatedAt,
    relatedProject: form.get('related_project') || null,
    developerName: form.get('developer_name') ?? '',
  });

  if (!input.success)
    return { status: 'error', message: 'Choose a published project and enter a developer name of up to 100 characters.' };

  const { data: publicId, error } = await supabase.rpc('save_buyer_related_project', {
    target_project: input.data.projectId,
    expected_updated_at: input.data.expectedUpdatedAt,
    related_project: input.data.relatedProject,
    developer_name: input.data.developerName,
  });
  if (error?.code === '22023')
    return { status: 'error', message: 'Choose another published project in this workspace.' };
  if (error)
    return { status: 'error', message: 'Could not save the featured project. Please try again.' };
  if (!publicId)
    return { status: 'error', message: 'This project has changed. Reload before saving.' };

  revalidatePath(`/dashboard/projects/${projectId}/controls`);
  revalidatePath(`/p/${publicId}`);
  redirect(`/dashboard/projects/${projectId}/controls?saved=1`);
}

export async function deleteProject(
  projectId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const { supabase, isPlatformAdmin } = await requireAccess();
  if (!isPlatformAdmin)
    return { status: 'error', message: 'Only platform admins can delete projects.' };
  const confirmation = z.string().min(2).max(160).safeParse(form.get('confirmed_name'));
  if (!z.uuid().safeParse(projectId).success || !confirmation.success)
    return { status: 'error', message: 'Enter the exact project name to confirm deletion.' };

  const { data: publicId, error } = await supabase.rpc('delete_project', {
    target_project: projectId,
    confirmed_name: confirmation.data,
  });
  if (error || !publicId)
    return {
      status: 'error',
      message:
        error?.code === '22023'
          ? 'The name did not match or the project no longer exists. Check the name or reload the page.'
          : 'The project could not be deleted. Please try again.',
    };

  revalidatePath('/dashboard/projects');
  revalidatePath(`/dashboard/projects/${projectId}`);
  revalidatePath(`/p/${publicId}`);
  redirect('/dashboard/projects?deleted=1');
}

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
      .update({ ...content.data, highlights: undefined })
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

export async function saveProjectHighlights(
  projectId: string,
  expectedHighlights: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const context = await requireAccess();
  const id = z.uuid().safeParse(projectId);
  const highlights = z.string().trim().max(2000).safeParse(form.get('highlights'));
  if (!id.success || !highlights.success)
    return { status: 'error', message: 'Enter up to 2,000 characters of highlights.' };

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
    .update({ highlights: highlights.data })
    .eq('id', id.data)
    .eq('highlights', expectedHighlights)
    .select('id')
    .maybeSingle();
  if (saved.error)
    return {
      status: 'error',
      message: 'The database could not save the highlights. Your edits are still in the form.',
    };
  if (!saved.data)
    return {
      status: 'error',
      message:
        'The saved highlights changed. Copy your edits before reloading to review the latest list.',
    };

  const path = `/dashboard/projects/${id.data}`;
  revalidatePath(path, 'layout');
  revalidatePath(path + '/highlights');
  return { status: 'success', message: 'Project highlights saved.' };
}
