import 'server-only';

import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createSupabaseClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

export const requireSession = cache(async () => {
  if (!getSupabaseConfig()) redirect('/login');
  const supabase = await createSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect('/login');
  return { supabase, user: data.user };
});

export const requireAccess = cache(async () => {
  const { supabase, user } = await requireSession();
  const [admin, memberships] = await Promise.all([
    supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
    supabase
      .from('memberships')
      .select('organisation_id,user_id,role,created_at')
      .eq('user_id', user.id),
  ]);
  if (admin.error || memberships.error) {
    throw new Error(
      'Workspace access could not be loaded. Check the database migration and connection.',
    );
  }
  return {
    supabase,
    user,
    isPlatformAdmin: Boolean(admin.data),
    memberships: memberships.data ?? [],
  };
});

/** Workspace names are only needed by directory, team and organisation forms. */
export const requireWorkspace = cache(async () => {
  const [context, organisations] = await Promise.all([
    requireAccess(),
    requireSession().then(({ supabase }) =>
      supabase.from('organisations').select('id,name').order('name'),
    ),
  ]);
  if (organisations.error) throw new Error('Workspaces could not be loaded. Please try again.');
  return { ...context, organisations: organisations.data ?? [] };
});
