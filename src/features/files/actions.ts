'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireProject } from '@/features/projects/access';
import { requireSession } from '@/features/auth/session';
import { canManageOrganisation } from '@/features/auth/access';
import { requireAccess } from '@/features/auth/session';
import type { FormState } from '@/features/auth/validation';
import { fileRequestSchema, fileMime, matchesFileSignature } from './validation';

export async function reserveFile(
  input: unknown,
): Promise<{ error: string } | { id: string; path: string; mime: string }> {
  const parsed = fileRequestSchema.safeParse(input);
  if (!parsed.success) return { error: 'Choose a file up to 20 MB with a simple filename.' };
  const value = parsed.data;
  const { supabase, project } = await requireProject(value.projectId, true);
  const mime = fileMime(value.name, value.kind);
  if (!mime)
    return {
      error:
        'Use PDF/DWG/DXF for source plans, PDF/JPG/PNG/WebP for documents, or JPG/PNG/WebP for photos.',
    };
  const id = crypto.randomUUID();
  const result = await supabase.from('project_files').insert({
    id,
    organisation_id: project.organisation_id,
    project_id: project.id,
    kind: value.kind,
    original_name: value.name,
    mime_type: mime,
    size_bytes: value.size,
  });
  if (result.error) return { error: 'The upload could not be prepared. Please try again.' };
  revalidatePath(`/dashboard/projects/${project.id}/files`);
  return { id, path: `${project.organisation_id}/${project.id}/${id}`, mime };
}
export async function finishFile(id: string): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(id).success) return { error: 'Invalid upload.' };
  const context = await requireAccess();
  const record = await context.supabase
    .from('project_files')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  const file = record.data;
  if (
    record.error ||
    !file ||
    file.archived_at ||
    !canManageOrganisation(context, file.organisation_id)
  )
    return { error: 'Upload access denied.' };
  const path = `${file.organisation_id}/${file.project_id}/${file.id}`;
  const download = await context.supabase.storage.from('project-files').download(path);
  if (download.error || !download.data)
    return { error: 'Upload could not be verified. You can archive it and try again.' };
  if (
    download.data.size !== file.size_bytes ||
    !matchesFileSignature(
      file.original_name,
      new Uint8Array(await download.data.slice(0, 256).arrayBuffer()),
    )
  ) {
    await context.supabase.rpc('archive_project_file', { file_id: id, archive: true });
    revalidatePath(`/dashboard/projects/${file.project_id}/files`);
    return { error: 'The file contents do not match its format. The upload was archived.' };
  }
  const result = await context.supabase.rpc('complete_project_file', { file_id: id });
  revalidatePath(`/dashboard/projects/${file.project_id}/files`);
  return result.error
    ? { error: 'The upload is stored but could not be completed. Please try again.' }
    : {};
}
export async function changeFile(_previous: FormState, form: FormData): Promise<FormState> {
  const id = z.uuid().safeParse(form.get('file_id'));
  if (!id.success) return { status: 'error', message: 'Invalid file.' };
  const context = await requireAccess();
  const result = await context.supabase
    .from('project_files')
    .select('*')
    .eq('id', id.data)
    .maybeSingle();
  const file = result.data;
  if (result.error || !file || !canManageOrganisation(context, file.organisation_id))
    return { status: 'error', message: 'File access denied.' };
  const operation = form.get('operation');
  if (operation === 'delete') {
    if (!file.archived_at || form.get('confirm_delete') !== 'on')
      return { status: 'error', message: 'Archive the file and confirm permanent deletion first.' };
    const deleted = await context.supabase.rpc('delete_archived_project_file', {
      file_id: file.id,
    });
    if (deleted.error) {
      if (deleted.error.code === '55000')
        return { status: 'error', message: 'Republish without this file before deleting it.' };
      if (deleted.error.code === '23503')
        return { status: 'error', message: 'This file is used by a layout revision.' };
      return { status: 'error', message: 'The file could not be deleted.' };
    }
    revalidatePath(`/dashboard/projects/${file.project_id}/files`);
    return {
      status: 'success',
      message: 'File deleted. Its upload is queued for storage cleanup.',
    };
  }
  if (operation === 'move-image') {
    if (file.kind === 'source' || !file.mime_type.startsWith('image/'))
      return { status: 'error', message: 'Only buyer images can move between sections.' };
    const changed = await context.supabase.rpc('move_buyer_image', {
      file_id: file.id,
      target_kind: file.kind === 'photo' ? 'document' : 'photo',
    });
    if (changed.error) return { status: 'error', message: 'The image could not be moved.' };
    revalidatePath(`/dashboard/projects/${file.project_id}/files`);
    return { status: 'success', message: 'Image moved. Republish to update the buyer page.' };
  }
  if (operation === 'archive' || operation === 'restore') {
    const changed = await context.supabase.rpc('archive_project_file', {
      file_id: file.id,
      archive: operation === 'archive',
    });
    if (changed.error) return { status: 'error', message: 'The file could not be updated.' };
  } else {
    const values = z
      .object({
        caption: z.string().trim().max(500),
        sort_order: z.coerce.number().int().min(0).max(10000),
        publish_requested: z.boolean(),
      })
      .safeParse({
        caption: form.get('caption'),
        sort_order: form.get('sort_order'),
        publish_requested: form.get('publish_requested') === 'on',
      });
    if (!values.success || (file.kind === 'source' && values.data.publish_requested))
      return { status: 'error', message: 'Check the caption, order and buyer visibility.' };
    const changed = await context.supabase
      .from('project_files')
      .update(values.data)
      .eq('id', file.id);
    if (changed.error) return { status: 'error', message: 'The file details could not be saved.' };
  }
  revalidatePath(`/dashboard/projects/${file.project_id}/files`);
  return { status: 'success', message: 'File updated.' };
}
export async function moveProjectPhoto(
  projectId: string,
  fileId: string,
  direction: -1 | 1,
  _previous: FormState,
): Promise<FormState> {
  const { supabase } = await requireProject(projectId, true);
  const { error } = await supabase.rpc('move_project_photo', {
    target_project: projectId,
    file_id: fileId,
    direction,
  });
  if (error)
    return { status: 'error', message: 'The photo could not be moved. Refresh and try again.' };
  revalidatePath(`/dashboard/projects/${projectId}/files`);
  return { status: 'success', message: 'Photo order updated.' };
}

export async function getFileDownload(id: string): Promise<{ url?: string; error?: string }> {
  if (!z.uuid().safeParse(id).success) return { error: 'Invalid file.' };
  const { supabase } = await requireSession();
  const result = await supabase
    .from('project_files')
    .select('*')
    .eq('id', id)
    .eq('upload_status', 'ready')
    .is('archived_at', null)
    .maybeSingle();
  const f = result.data;
  if (result.error || !f) return { error: 'This file is unavailable.' };
  const signed = await supabase.storage
    .from('project-files')
    .createSignedUrl(`${f.organisation_id}/${f.project_id}/${f.id}`, 60, {
      download: f.original_name,
    });
  return signed.error
    ? { error: 'Download could not be prepared.' }
    : { url: signed.data.signedUrl };
}
