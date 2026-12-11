import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './config';

export function hasInvitationCredentials(): boolean {
  return Boolean(getSupabaseConfig() && process.env.SUPABASE_SECRET_KEY);
}

/** Only for sending Auth invitations, after checking the caller's workspace role. */
export function createAuthAdminClient() {
  const config = getSupabaseConfig();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!config || !key) return null;
  return createClient(config.url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
