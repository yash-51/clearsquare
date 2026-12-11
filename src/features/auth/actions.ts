'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createSupabaseClient } from '@/lib/supabase/server';
import { getSiteUrl } from '@/lib/site-url';
import {
  emailSchema,
  emailSessionSchema,
  isAuthServiceUnavailable,
  loginSchema,
  passwordSchema,
  type FormState,
} from './validation';

export async function completeEmailSession(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const parsed = emailSessionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      status: 'error',
      message: 'This link is invalid. Request a fresh invitation or reset link.',
    };
  const supabase = await createSupabaseClient('write');
  const { error } = await supabase.auth.setSession({
    access_token: parsed.data.access_token,
    refresh_token: parsed.data.refresh_token,
  });
  if (error)
    return { status: 'error', message: 'This link has expired. Please request a fresh link.' };
  const identity = await supabase.auth.getUser();
  if (identity.error || !identity.data.user) {
    await supabase.auth.signOut({ scope: 'local' });
    return {
      status: 'error',
      message: 'Your identity could not be verified. Request a fresh link.',
    };
  }
  redirect('/reset-password');
}

export async function signIn(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0].message };
  const supabase = await createSupabaseClient('write');
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (isAuthServiceUnavailable(error))
    return {
      status: 'error',
      message: 'Sign-in is temporarily unavailable. Please try again shortly.',
    };
  if (error)
    return {
      status: 'error',
      message: 'Unable to sign in. Check your email and password, then try again.',
    };
  const accepted = await supabase.rpc('accept_my_invitations', {});
  if (accepted.error) {
    await supabase.auth.signOut({ scope: 'local' });
    return {
      status: 'error',
      message: 'We could not open your workspace. Please try again later.',
    };
  }
  redirect('/dashboard/projects');
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseClient('write');
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw new Error('Sign out could not be completed. Please try again.');
  redirect('/login');
}

export async function requestPasswordReset(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const parsed = emailSchema.safeParse(form.get('email'));
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0].message };
  const supabase = await createSupabaseClient('write');
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${getSiteUrl()}/auth/confirm`,
  });
  if (isAuthServiceUnavailable(error))
    return {
      status: 'error',
      message: 'Password reset is temporarily unavailable. Please try again shortly.',
    };
  // Deliberately identical for unknown emails, provider throttling and accepted requests.
  return {
    status: 'success',
    message:
      'If this email has an account, a reset link will arrive shortly. Check your inbox and spam folder.',
  };
}

export async function updatePassword(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = passwordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0].message };
  const supabase = await createSupabaseClient('write');
  const { data: identity, error: identityError } = await supabase.auth.getUser();
  if (identityError || !identity.user) {
    return {
      status: 'error',
      message: 'Your session expired. Request a fresh password reset link.',
    };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error)
    return {
      status: 'error',
      message: 'The password could not be saved. Try a different password or request a fresh link.',
    };
  // Invitations are accepted by a verified identity, never a user-selected role.
  const accepted = await supabase.rpc('accept_my_invitations', {});
  if (accepted.error)
    return {
      status: 'error',
      message:
        'Password saved. Your workspace is temporarily unavailable; please sign in again shortly.',
    };
  redirect('/dashboard/projects');
}

export async function confirmEmailLink(_previous: FormState, form: FormData): Promise<FormState> {
  const tokenHash = form.get('token_hash');
  const type = form.get('type');
  if (
    typeof tokenHash !== 'string' ||
    tokenHash.length < 1 ||
    tokenHash.length > 1024 ||
    (type !== 'invite' && type !== 'recovery')
  ) {
    return {
      status: 'error',
      message: 'This link is invalid. Request a fresh invitation or password reset.',
    };
  }
  const supabase = await createSupabaseClient('write');
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error)
    return {
      status: 'error',
      message: 'This link has expired or has already been used. Please request a fresh link.',
    };
  redirect('/reset-password');
}

export async function acceptInvitations(_previous: FormState, _form: FormData): Promise<FormState> {
  const supabase = await createSupabaseClient('write');
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect('/login');
  const result = await supabase.rpc('accept_my_invitations', {});
  if (result.error)
    return { status: 'error', message: 'Invitations could not be checked. Please try again.' };
  revalidatePath('/dashboard', 'layout');
  return {
    status: 'success',
    message:
      result.data > 0
        ? 'Workspace access updated. Your projects and team are now available.'
        : 'No pending invitations for this account. Ask your administrator to check the invited email address.',
  };
}
