import { z } from 'zod';
import type { PlotInventory } from '@/lib/supabase/database.types';
import { matchesPlotQuery, type InventoryPlot } from './plot-summary';
import { inventoryInput, type InventoryStatus } from './model';

export const availabilityBatchSchema = z.object({
  project_id: z.uuid(),
  changes: z
    .array(inventoryInput)
    .min(1)
    .max(500)
    .refine(
      (changes) =>
        new Set(changes.map((change) => change.plot_id.toLowerCase())).size === changes.length,
      'Choose each plot only once.',
    ),
});
export type AvailabilityChange = z.infer<typeof inventoryInput>;
export type AvailabilityDraft = AvailabilityChange & { before: InventoryStatus };
export type AvailabilityDrafts = Record<string, AvailabilityDraft>;
export type AvailabilitySaveResult = {
  status: 'success' | 'error';
  message: string;
  inventory: PlotInventory[];
};

/** Returned acknowledgements bridge the gap until refreshed server props arrive. */
export function latestInventory(rows: PlotInventory[], acknowledged: PlotInventory[] = []) {
  const latest = new Map<string, PlotInventory>();
  for (const row of [...rows, ...acknowledged]) {
    if ((latest.get(row.plot_id)?.version ?? -1) < row.version) latest.set(row.plot_id, row);
  }
  return latest;
}

/** Keep the original version; unchanged choices retain their retry key. Reverts remove drafts. */
export function stageAvailability(
  drafts: AvailabilityDrafts,
  ids: string[],
  status: InventoryStatus,
  saved: ReadonlyMap<string, PlotInventory>,
  createKey: () => string = () => crypto.randomUUID(),
) {
  const next = { ...drafts };
  for (const id of ids) {
    const previous = next[id],
      row = saved.get(id);
    const before = previous?.before ?? row?.status ?? 'unknown';
    if (status === before) {
      delete next[id];
      continue;
    }
    if (previous?.status === status) continue;
    next[id] = {
      plot_id: id,
      status,
      before,
      version: previous?.version ?? row?.version ?? 0,
      request_key: createKey(),
    };
  }
  return next;
}

export function availabilityMatches(
  plot: InventoryPlot,
  query: string,
  filter: InventoryStatus | '',
  saved?: PlotInventory,
) {
  return (!filter || (saved?.status ?? 'unknown') === filter) && matchesPlotQuery(plot, query);
}

export function availabilityReceipt(changes: AvailabilityChange[], saved: PlotInventory[]) {
  const expected = new Map(changes.map((change) => [change.plot_id, change]));
  const newer = saved.some((row) => {
    const change = expected.get(row.plot_id);
    return change && (row.version > change.version + 1 || row.status !== change.status);
  });
  return newer
    ? 'Save confirmed. Some plots have since been updated by your team. The latest statuses are shown; newer changes were preserved.'
    : `Saved ${changes.length} ${changes.length === 1 ? 'plot' : 'plots'}. Availability and history have been updated.`;
}
