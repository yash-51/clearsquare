import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSupabaseConfig } from './config';
import type { Database } from './database.types';
import { timedFetch } from './timed-fetch';

/** One client per request. Only actions and route handlers may write cookies. */
export async function createSupabaseClient(mode: 'read' | 'write' = 'read') {
  const config = getSupabaseConfig();
  if (!config) throw new Error('Supabase environment is not configured.');
  const store = await cookies();
  const trace = process.env.APEXPLOT_PERF_TRACE === '1' ? crypto.randomUUID().slice(0, 8) : null;
  return createServerClient<Database>(config.url, config.publishableKey, {
    ...(trace
      ? {
          global: {
            fetch: timedFetch(fetch, (timing) =>
              console.info('[apexplot:backend]', JSON.stringify({ trace, ...timing })),
            ),
          },
        }
      : {}),
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        // Proxy refreshes cookies before Server Components render.
        if (mode === 'read') return;
        for (const { name, value, options } of values) store.set(name, value, options);
      },
    },
  });
}
