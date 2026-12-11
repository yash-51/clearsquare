'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireAccess } from '@/features/auth/session';
import { canInviteRole } from '@/features/auth/access';
import { emailSchema, type FormState } from '@/features/auth/validation';
import { createAuthAdminClient } from '@/lib/supabase/admin';
import { getSiteUrl } from '@/lib/site-url';

const nameSchema = z.string().trim().min(2).max(120);
const inviteSchema = z.object({
  organisationId: z.uuid(),
  email: emailSchema,
  role: z.enum(['owner', 'sales']),
});

export async function createOrganisation(_previous: FormState, form: FormData): Promise<FormState> {
  const context = await requireAccess();
  if (!context.isPlatformAdmin)
    return { status: 'error', message: 'Only a platform admin can create a workspace.' };
  const name = nameSchema.safeParse(form.get('name'));
  if (!name.success)
    return { status: 'error', message: 'Use a workspace name between 2 and 120 characters.' };
  const result = await context.supabase.rpc('create_organisation', {
    organisation_name: name.data,
  });
  if (result.error?.code === '23505')
    return {
      status: 'error',
      message:
        'A workspace with this name already exists. Use the existing workspace to create a project.',
    };
  if (result.error)
    return { status: 'error', message: 'The workspace could not be created. Please try again.' };
  revalidatePath('/dashboard', 'layout');
  return {
    status: 'success',
    message: 'Workspace created. Select Create project next to the workspace name to get started.',
  };
}

export async function inviteMember(_previous: FormState, form: FormData): Promise<FormState> {
  const context = await requireAccess();
  const parsed = inviteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { status: 'error', message: 'Choose a workspace, role and valid email address.' };
  const { organisationId, email, role } = parsed.data;
  if (!canInviteRole(context, organisationId, role))
    return { status: 'error', message: 'You cannot invite this role to this workspace.' };
  const admin = createAuthAdminClient();
  if (!admin)
    return {
      status: 'error',
      message: 'Invitation delivery is not configured yet. Contact the platform administrator.',
    };
  const redirectTo = `${getSiteUrl()}/auth/confirm`;
  const reservation = await context.supabase.rpc('reserve_invitation', {
    target_organisation: organisationId,
    invite_email: email,
    invite_role: role,
  });
  if (reservation.error)
    return {
      status: 'error',
      message: 'The invitation could not be created. Check your workspace access.',
    };
  const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  revalidatePath('/dashboard/team');
  if (error?.code === 'email_exists' || error?.code === 'user_already_exists') {
    return {
      status: 'success',
      message:
        'Access invitation saved. This person already has an account; they can sign in and accept pending invitations.',
    };
  }
  if (error)
    return {
      status: 'error',
      message:
        'The invitation is saved, but its email could not be sent. Check email delivery settings and retry, or revoke it below.',
    };
  return {
    status: 'success',
    message: 'Invitation sent. Workspace access begins when the recipient verifies their email.',
  };
}

export async function revokeInvitation(form: FormData): Promise<void> {
  const context = await requireAccess();
  const id = z.uuid().safeParse(form.get('invitationId'));
  if (!id.success) throw new Error('Invalid invitation.');
  // The RPC independently checks organisation ownership and restricts owner invitations to admins.
  const result = await context.supabase.rpc('revoke_invitation', { invitation_id: id.data });
  if (result.error) throw new Error('This invitation could not be revoked.');
  revalidatePath('/dashboard/team');
}
