import 'server-only';
import { readProject } from '@/features/projects/read-project';
import { getInventoryPlots } from './plot-queries';

export function getAvailabilityWorkspace(id: string) {
  return readProject(id, async (db, access) => {
    const [layout, inventory, events] = await Promise.all([
      getInventoryPlots(
        db,
        id,
        access.then((context) => context.canManage),
      ),
      db.from('plot_inventory').select('*').eq('project_id', id),
      db
        .from('inventory_events')
        .select('*')
        .eq('project_id', id)
        .order('created_at', { ascending: false })
        .limit(100),
    ]);
    if (inventory.error || events.error) throw new Error('Inventory could not be loaded.');
    return { ...layout, inventory: inventory.data, events: events.data };
  });
}
