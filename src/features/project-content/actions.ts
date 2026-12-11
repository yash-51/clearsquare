'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import type { FormState } from '@/features/auth/validation';
import { amenitySchema, nearbySchema } from './validation';
export async function saveResource(
  _previous: FormState,
  form: FormData,
): Promise<FormState & { updatedAt?: string }> {
  const projectId = z.uuid().safeParse(form.get('project_id'));
  const kind = form.get('kind');
  if (!projectId.success || (kind !== 'amenity' && kind !== 'nearby'))
    return { status: 'error', message: 'Invalid project content.' };
  const { supabase, project } = await requireProject(projectId.data, true);
  const id = form.get('id');
  const table = kind === 'amenity' ? 'amenities' : 'nearby_places';
  if (id && !z.uuid().safeParse(id).success)
    return { status: 'error', message: 'Invalid content record.' };
  const version = z.iso.datetime({ offset: true }).safeParse(form.get('updated_at'));
  if (id && !version.success)
    return { status: 'error', message: 'Reload before editing this record.' };
  const operation = form.get('operation');
  let error: unknown;
  let savedId: string | undefined;
  let updatedAt: string | undefined;
  if (operation === 'archive' || operation === 'restore') {
    if (!id || !version.success) return { status: 'error', message: 'Invalid content record.' };
    const saved = await supabase
      .from(table)
      .update({ is_active: operation === 'restore' })
      .eq('id', String(id))
      .eq('project_id', project.id)
      .eq('updated_at', version.data)
      .select('id,updated_at')
      .maybeSingle();
    error = saved.error;
    savedId = saved.data?.id;
    updatedAt = saved.data?.updated_at;
  } else if (kind === 'amenity') {
    const parsed = amenitySchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { status: 'error', message: parsed.error.issues[0].message };
    const result =
      id && version.success
        ? await supabase
            .from('amenities')
            .update(parsed.data)
            .eq('id', String(id))
            .eq('project_id', project.id)
            .eq('updated_at', version.data)
            .select('id,updated_at')
            .maybeSingle()
        : await supabase
            .from('amenities')
            .insert({
              ...parsed.data,
              organisation_id: project.organisation_id,
              project_id: project.id,
            })
            .select('id,updated_at')
            .single();
    error = result.error;
    savedId = result.data?.id;
    updatedAt = result.data?.updated_at;
  } else {
    const parsed = nearbySchema.safeParse({
      ...Object.fromEntries(form),
      distance_unit: form.get('distance_unit') || null,
      distance_basis: form.get('distance_basis') || null,
    });
    if (!parsed.success) return { status: 'error', message: parsed.error.issues[0].message };
    const result =
      id && version.success
        ? await supabase
            .from('nearby_places')
            .update(parsed.data)
            .eq('id', String(id))
            .eq('project_id', project.id)
            .eq('updated_at', version.data)
            .select('id,updated_at')
            .maybeSingle()
        : await supabase
            .from('nearby_places')
            .insert({
              ...parsed.data,
              organisation_id: project.organisation_id,
              project_id: project.id,
            })
            .select('id,updated_at')
            .single();
    error = result.error;
    savedId = result.data?.id;
    updatedAt = result.data?.updated_at;
  }
  if (error)
    return { status: 'error', message: 'The record could not be saved. Please try again.' };
  if (!savedId)
    return {
      status: 'error',
      message: 'This record changed. Reload to review the latest version.',
    };
  revalidatePath(`/dashboard/projects/${project.id}/content`);
  return {
    status: 'success',
    updatedAt,
    message:
      operation === 'archive'
        ? 'Archived. You can restore it below.'
        : operation === 'restore'
          ? 'Restored.'
          : 'Saved to the private draft.',
  };
}
