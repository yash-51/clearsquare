'use server';
import { z } from 'zod';
import { requireProject } from '@/features/projects/access';
export async function getPreviewAsset(
  projectId: string,
  fileId: string,
): Promise<{ url: string } | { error: string }> {
  if (!z.uuid().safeParse(fileId).success) return { error: 'File unavailable.' };
  const { supabase, project } = await requireProject(projectId);
  const result = await supabase
    .from('project_files')
    .select('*')
    .eq('project_id', project.id)
    .eq('id', fileId)
    .neq('kind', 'source')
    .eq('publish_requested', true)
    .eq('upload_status', 'ready')
    .is('archived_at', null)
    .maybeSingle();
  const file = result.data;
  if (result.error || !file) return { error: 'This file is no longer available in the preview.' };
  const signed = await supabase.storage
    .from('project-files')
    .createSignedUrl(
      `${file.organisation_id}/${file.project_id}/${file.id}`,
      60,
      file.mime_type === 'application/pdf' ? { download: file.original_name } : undefined,
    );
  return signed.error
    ? { error: 'File could not be opened. Please try again.' }
    : { url: signed.data.signedUrl };
}
