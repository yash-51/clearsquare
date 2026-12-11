import 'server-only';
import { readProject } from '@/features/projects/read-project';
import { readQuery } from '@/lib/supabase/read-query';
import { getInventoryPlots } from './plot-queries';

export function getPricingWorkspace(id: string) {
  return readProject(id, async (db, access) => {
    const [layout, prices] = await Promise.all([
      getInventoryPlots(
        db,
        id,
        access.then((context) => context.canManage),
      ),
      readQuery(() => db.from('plot_prices').select('*').eq('project_id', id)),
    ]);
    if (prices.error) throw new Error('Prices could not be loaded. Check the database setup.');
    return { plots: layout.plots, prices: prices.data };
  });
}
