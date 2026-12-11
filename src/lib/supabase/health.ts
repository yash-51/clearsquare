import 'server-only';
import { after } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

export function createHealthServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_MAP_SERVER_KEY?.trim();
  return url && key
    ? createClient<Database>(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : null;
}

const observed = new Map<string, number>();
let minute = -1;

/** Group observations in each warm instance before the database groups across instances. */
export function deferHealthObservation(
  key: string,
  minutes: number,
  write: (client: SupabaseClient<Database>, signal: AbortSignal) => PromiseLike<{ error: unknown }>,
) {
  if (!process.env.SUPABASE_MAP_SERVER_KEY) return;
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) {
    minute = now;
    for (const [entry, until] of observed) if (until <= now) observed.delete(entry);
  }
  if (observed.has(key)) return;
  observed.set(key, now - (now % minutes) + minutes);

  after(async () => {
    try {
      const client = createHealthServerClient();
      if (!client) return;
      const result = await write(client, AbortSignal.timeout(2000));
      if (result.error) throw new Error('Telemetry unavailable');
    } catch {
      console.warn('Health observation unavailable');
    }
  });
}
