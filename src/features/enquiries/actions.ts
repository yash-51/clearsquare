'use server';

import { observeOperation } from '@/features/operations/observations';
import { enquiryIssue } from '@/features/operations/model';
import { after } from 'next/server';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { z } from 'zod';
import { dispatchBackgroundNotifications } from '@/features/notifications/dispatcher';
import { revalidatePath } from 'next/cache';
import { createSupabaseClient } from '@/lib/supabase/server';
import { enquiryInput, enquiryUpdate, type EnquiryFormState } from './model';
import type { FormState } from '@/features/auth/validation';

export async function submitEnquiry(
  _previous: EnquiryFormState,
  form: FormData,
): Promise<EnquiryFormState> {
  const input = enquiryInput.safeParse(Object.fromEntries(form));
  if (!input.success)
    return {
      status: 'error',
      message: input.error.issues[0]?.message ?? 'Check the form and try again.',
    };
  try {
    const supabase = await createSupabaseClient('write');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user)
      return {
        status: 'error',
        message: 'Your private preview session ended. Sign in again before sending.',
      };
    const p = input.data;
    const { data, error } = await supabase.rpc('submit_enquiry', {
      target_project: p.project_id,
      target_revision: p.revision_id,
      target_plot: p.plot_id,
      buyer_name: p.name,
      buyer_phone: p.phone,
      buyer_email: p.email,
      buyer_message: p.message,
      contact_consent: true,
      request_id: p.request_key,
    });
    if (error || !data)
      return {
        status: 'error',
        message:
          error?.code === '54000'
            ? 'Please wait a minute before sending another enquiry.'
            : error?.code === '42501'
              ? 'This preview is no longer available to your account.'
              : 'Your enquiry could not be confirmed. Retry with the same details; it will only be saved once.',
      };
    after(dispatchBackgroundNotifications);
    revalidatePath(`/dashboard/projects/${p.project_id}/enquiries`);
    return {
      status: 'success',
      message: 'Your enquiry has been saved for the project team.',
      reference: data,
    };
  } catch {
    return {
      status: 'error',
      message: 'Connection interrupted. Retry with the same details; it will only be saved once.',
    };
  }
}
export async function updateEnquiry(_previous: FormState, form: FormData): Promise<FormState> {
  const input = enquiryUpdate.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: 'error', message: 'Choose a valid enquiry status.' };
  try {
    const supabase = await createSupabaseClient('write');
    const p = input.data;
    const { error } = await supabase.rpc('update_enquiry_status', {
      target_enquiry: p.id,
      new_status: p.status,
      expected_version: p.version,
      request_id: p.request_key,
    });
    if (error)
      return {
        status: 'error',
        message:
          error.code === '40001'
            ? 'This enquiry changed. Reload before saving.'
            : 'The status could not be saved. Check access and try again.',
      };
    revalidatePath(`/dashboard/projects/${p.project_id}/enquiries`);
    return { status: 'success', message: 'Enquiry status saved.' };
  } catch {
    return { status: 'error', message: 'Connection interrupted. Retry to confirm the update.' };
  }
}

/** Anonymous append-only intake; no cookie identity, no public lead reads. */
export async function submitPublicEnquiry(
  _previous: EnquiryFormState,
  form: FormData,
): Promise<EnquiryFormState> {
  const input = enquiryInput
    .extend({ public_id: z.uuid(), edition_id: z.uuid(), website: z.literal('').optional() })
    .safeParse(Object.fromEntries(form));
  if (!input.success)
    return { status: 'error', message: input.error.issues[0]?.message ?? 'Check the form.' };
  const p = input.data;
  try {
    const { data, error } = await createPublicSupabaseClient().rpc('submit_public_enquiry', {
      public_key: p.public_id,
      edition_id: p.edition_id,
      target_plot: p.plot_id,
      buyer_name: p.name,
      buyer_phone: p.phone,
      buyer_email: p.email,
      buyer_message: p.message,
      contact_consent: true,
      request_id: p.request_key,
    });
    if (error || !data) {
      const issue = enquiryIssue(error?.code);
      if (issue) observeOperation(p.public_id, p.edition_id, 'enquiry_save', issue);
      return {
        status: 'error',
        message:
          error?.code === '54000'
            ? 'Please wait before sending another enquiry.'
            : error?.code === '42501'
              ? 'This buyer page changed. Reopen the project link before sending.'
              : 'Your enquiry could not be confirmed. Retry the same details; it will only be saved once.',
      };
    }
    after(dispatchBackgroundNotifications);
    return {
      status: 'success',
      reference: data,
      message: 'Your enquiry has been saved for the project team.',
    };
  } catch {
    observeOperation(p.public_id, p.edition_id, 'enquiry_save', 'unavailable');
    return {
      status: 'error',
      message: 'Connection interrupted. Retry the same details to confirm your enquiry.',
    };
  }
}
