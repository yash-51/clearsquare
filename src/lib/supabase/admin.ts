import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './config';
import type { Database } from './database.types';

export function hasInvitationCredentials(): boolean {
  return Boolean(getSupabaseConfig() && process.env.SUPABASE_SECRET_KEY);
}

/** Only for sending Auth invitations, after checking the caller's workspace role. */
export function createAuthAdminClient() {
  return createSupabaseServiceClient();
}

/** Use for server jobs or after checking the caller's authorization. */
export function createSupabaseServiceClient() {
  const config = getSupabaseConfig();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!config || !key) return null;
  return createClient<Database>(config.url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
