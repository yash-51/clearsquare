'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireProject } from '@/features/projects/access';
import { checkAfterPublication } from '@/features/operations/buyer-monitor';
import type { FormState } from '@/features/auth/validation';
import { publicationInput } from './model';
export async function publishProject(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = publicationInput.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { status: 'error', message: 'Review the information and confirm publication.' };
  const p = parsed.data;
  const { supabase, project } = await requireProject(p.project_id, true);
  const { data: editionId, error } = await supabase.rpc('publish_project', {
    target_project: p.project_id,
    target_revision: p.revision_id,
    expected_version: p.version,
    request_id: p.request_key,
    include_location: p.include_location === 'on',
    include_content: p.include_content === 'on',
    include_assets: p.include_assets === 'on',
    acknowledged: true,
  });
  if (error)
    return {
      status: 'error',
      message:
        error.code === '40001'
          ? 'Publication changed. Reload before publishing.'
          : 'Could not publish. Check the saved layout and placement, then retry.',
    };
  if (editionId) checkAfterPublication(project.public_id, editionId);
  revalidatePath(`/dashboard/projects/${p.project_id}/publish`);
  return {
    status: 'success',
    message: `Published successfully. The stable buyer link now shows this edition. ${
      p.include_content === 'on'
        ? 'Amenities and nearby places are included with their stated status.'
        : 'Amenities and nearby places were excluded.'
    }`,
  };
}
export async function changePublication(_previous: FormState, form: FormData): Promise<FormState> {
  const input = z
    .object({
      project_id: z.uuid(),
      publication_id: z.union([z.uuid(), z.literal('')]),
      version: z.coerce.number().int().min(0),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { status: 'error', message: 'Invalid publication request.' };
  const p = input.data;
  const { supabase, project } = await requireProject(p.project_id, true);
  const { error } = await supabase.rpc('set_project_publication', {
    target_project: p.project_id,
    target_publication: p.publication_id || null,
    expected_version: p.version,
  });
  if (error)
    return { status: 'error', message: 'Could not update publication. Reload and try again.' };
  if (p.publication_id) checkAfterPublication(project.public_id, p.publication_id);
  revalidatePath(`/dashboard/projects/${p.project_id}/publish`);
  return {
    status: 'success',
    message: p.publication_id
      ? 'Earlier edition restored at the same link.'
      : 'Unpublished. New buyer requests are blocked.',
  };
}

export async function publishPlotDimensions(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const parsed = z
    .object({
      target_project: z.uuid(),
      expected_version: z.coerce.number().int().min(0),
      request_id: z.uuid(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: 'error', message: 'Invalid publication request.' };

  const projectId = parsed.data.target_project;
  const { supabase, project } = await requireProject(projectId, true);
  const { data: editionId, error } = await supabase.rpc('publish_plot_dimensions', parsed.data);
  if (error) {
    return {
      status: 'error',
      message:
        error.code === '40001'
          ? 'Publication changed. Reload before publishing.'
          : 'Plot dimensions could not be published. Try again.',
    };
  }
  if (editionId) checkAfterPublication(project.public_id, editionId);
  revalidatePath(`/dashboard/projects/${projectId}/publish`);
  return {
    status: 'success',
    message: 'Plot dimensions are published at the existing buyer link.',
  };
}
