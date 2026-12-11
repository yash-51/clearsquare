import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, LayoutRevision } from '@/lib/supabase/database.types';
import type { InventoryPlot } from './plot-summary';
import { readQuery } from '@/lib/supabase/read-query';
import { selectLayoutPlots } from './layout-selection';

export function getInventoryPlots(
  db: SupabaseClient<Database>,
  projectId: string,
  canManage: Promise<boolean>,
) {
  const revision = async (reviewedOnly: boolean) => {
    const result = await readQuery(() =>
      db
        .from('layout_revisions')
        // Existing composite foreign key embeds the schedule in the same database request.
        // No polygon geometry or private plot notes are sent to the inventory editors.
        .select(
          'id,revision_number,status,plot_geometries(plot_id,label,aliases,kind,source_area,area_unit)',
        )
        .eq('project_id', projectId)
        .in('status', reviewedOnly ? ['reviewed'] : ['ready_for_review', 'reviewed'])
        .order('revision_number', { ascending: false })
        .limit(1)
        .maybeSingle()
        .overrideTypes<
          | (Pick<LayoutRevision, 'id' | 'revision_number' | 'status'> & {
              plot_geometries: InventoryPlot[];
            })
          | null,
          { merge: false }
        >(),
    );
    if (result.error) throw new Error('The inventory layout could not be loaded.');
    if (!result.data) return null;
    const { plot_geometries: plots, ...head } = result.data;
    return {
      revision: head,
      plots: plots.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
    };
  };
  return selectLayoutPlots(
    canManage,
    () => revision(false),
    () => revision(true),
  );
}
