import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './config';
import type { Database } from './database.types';
/** Cookie-free anonymous client: public routes can never inherit a workspace identity. */
export function createPublicSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error('Database configuration unavailable.');
  return createClient<Database>(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
