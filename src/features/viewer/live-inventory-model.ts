import { z } from 'zod';
import { priceText } from '@/features/inventory/pricing-model';
import type { ViewerData } from './model';

export const inventorySnapshotSchema = z.object({
  checked_at: z.iso.datetime({ offset: true }),
  plots: z
    .array(
      z.object({
        id: z.uuid(),
        status: z.enum(['unknown', 'available', 'hold', 'sold']),
        inventory_updated_at: z.iso.datetime({ offset: true }).nullable(),
        price_updated_at: z.iso.datetime({ offset: true }).nullable(),
        price: z
          .object({
            amount_paise: z.number().int().min(0).max(100000000000000),
            basis: z.enum(['total', 'sq_ft', 'sq_yd', 'sq_m']),
          })
          .nullable(),
      }),
    )
    .max(10000),
});
export type InventorySnapshot = z.infer<typeof inventorySnapshotSchema>;
export function mergeInventory(data: ViewerData, snapshot: InventorySnapshot): ViewerData {
  const updates = new Map(snapshot.plots.map((p) => [p.id, p]));
  // Reject incomplete/foreign snapshots instead of displaying a misleading success time.
  if (
    updates.size !== data.plots.length ||
    snapshot.plots.length !== updates.size ||
    data.plots.some((p) => !updates.has(p.id))
  )
    throw new Error('Inventory snapshot does not match this revision.');
  let changed = false;
  const plots = data.plots.map((p) => {
    const next = updates.get(p.id)!;
    const askingPrice = priceText(next.price ?? undefined);
    if (
      p.status === next.status &&
      p.askingPrice === askingPrice &&
      p.inventoryUpdatedAt === next.inventory_updated_at &&
      p.priceUpdatedAt === next.price_updated_at
    )
      return p;
    changed = true;
    return {
      ...p,
      status: next.status,
      askingPrice,
      inventoryUpdatedAt: next.inventory_updated_at,
      priceUpdatedAt: next.price_updated_at,
    };
  });
  return changed ? { ...data, plots } : data;
}
