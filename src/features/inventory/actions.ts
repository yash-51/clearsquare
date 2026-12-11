'use server';
import { revalidatePath } from 'next/cache';
import { requireSession } from '@/features/auth/session';
import type { FormState } from '@/features/auth/validation';
import { inventoryInput, inventoryLabels } from './model';

export async function saveAvailability(_previous: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireSession();
  const input = inventoryInput.safeParse(Object.fromEntries(form));
  if (!input.success)
    return { status: 'error', message: 'Choose a plot and valid availability, then try again.' };
  const { data, error } = await supabase.rpc('save_plot_availability', {
    target_plot: input.data.plot_id,
    new_status: input.data.status,
    expected_version: input.data.version,
    request_key: input.data.request_key,
  });
  if (error || !data)
    return {
      status: 'error',
      message:
        error?.code === '40001'
          ? 'Someone changed this plot after you opened it. Reload to review their update before saving.'
          : error?.code === '42501'
            ? 'You cannot update this plot. Sales users need a reviewed layout in their workspace.'
            : 'Availability could not be saved. Reload the latest inventory and try again.',
    };
  revalidatePath(`/dashboard/projects/${data.project_id}/inventory`);
  revalidatePath('/preview/projects/[id]/[revisionId]', 'page');
  return {
    status: 'success',
    message: `Saved as ${inventoryLabels[data.status]}. The change is recorded in history.`,
  };
}
