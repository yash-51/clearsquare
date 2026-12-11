import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { requireSession } from '@/features/auth/session';
import { requireProject } from './access';

/** Overlap project-scoped RLS reads with role/project checks after verified authentication.
 * Nothing is returned or rendered until both authorization and the reads have completed.
 * The loader must only read this project's rows, never perform side effects.
 */
export async function readProject<T>(
  id: string,
  read: (db: SupabaseClient<Database>, access: ReturnType<typeof requireProject>) => PromiseLike<T>,
  manage = false,
) {
  const access = requireProject(id, manage);
  const resources = requireSession().then(({ supabase }) => read(supabase, access));
  const [context, result] = await Promise.all([access, resources]);
  return { ...context, result };
}
