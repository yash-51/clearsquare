import 'server-only';
import { createSupabaseServiceClient } from '@/lib/supabase/admin';

export async function cleanUpDeletedProjectFiles() {
  const supabase = createSupabaseServiceClient();
  if (!supabase) return;

  // Allow any in-flight uploads to settle before cleaning the project prefix.
  const cutoff = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data: queued, error } = await supabase
    .from('deleted_project_files')
    .select('object_path')
    .lte('queued_at', cutoff)
    .order('queued_at')
    .order('object_path')
    .limit(100);
  if (error) throw new Error('Could not read deleted project file queue');
  if (!queued?.length) return;

  const paths = queued.map(({ object_path }) => object_path);
  const removal = await supabase.storage.from('project-files').remove(paths);
  if (removal.error) throw new Error('Could not remove deleted project files from Storage');

  const acknowledgement = await supabase
    .from('deleted_project_files')
    .delete()
    .in('object_path', paths);
  if (acknowledgement.error) throw new Error('Could not acknowledge deleted project files');
}
