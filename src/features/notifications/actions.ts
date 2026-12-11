'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import type { FormState } from '@/features/auth/validation';
import { dispatchNotifications } from './dispatcher';
export async function saveNotificationSettings(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const parsed = z
    .object({ project_id: z.uuid(), recipient: z.union([z.literal(''), z.email().max(254)]) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { status: 'error', message: 'Enter a valid notification email or leave it empty.' };
  const { supabase } = await requireProject(parsed.data.project_id, true);
  const { error } = await supabase.rpc('save_enquiry_settings', {
    target_project: parsed.data.project_id,
    recipient: parsed.data.recipient,
  });
  if (error) return { status: 'error', message: 'Could not save notification settings.' };
  revalidatePath(`/dashboard/projects/${parsed.data.project_id}/edit`);
  return {
    status: 'success',
    message: 'Notification email saved. Queued notifications are retained.',
  };
}
export async function retryNotifications(_previous: FormState, form: FormData): Promise<FormState> {
  const id = z.uuid().safeParse(form.get('project_id'));
  if (!id.success) return { status: 'error', message: 'Invalid project.' };
  const { supabase } = await requireProject(id.data, true);
  try {
    const result = await dispatchNotifications(supabase, id.data);
    revalidatePath(`/dashboard/projects/${id.data}/enquiries`);
    return {
      status: result.configured ? 'success' : 'error',
      message: result.configured
        ? `Queue processed. ${result.accepted} accepted by the email provider. Delivery is not yet confirmed.`
        : 'Email service is not configured. Enquiries and queued notifications remain saved.',
    };
  } catch {
    return {
      status: 'error',
      message: 'Notification retry could not finish. Enquiries remain saved.',
    };
  }
}
