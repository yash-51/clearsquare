import { z } from 'zod';

export const inventoryStatuses = ['unknown', 'available', 'hold', 'sold'] as const;
export type InventoryStatus = (typeof inventoryStatuses)[number];
export const inventoryLabels: Record<InventoryStatus, string> = {
  unknown: 'No info',
  available: 'Available',
  hold: 'On hold',
  sold: 'Sold',
};
export const inventoryColors: Record<InventoryStatus, string> = {
  unknown: '#c4cbd2',
  available: '#64ce8a',
  hold: '#73b9ee',
  sold: '#ef8580',
};
export const inventoryInput = z.object({
  plot_id: z.uuid(),
  status: z.enum(inventoryStatuses),
  version: z.coerce.number().int().min(0).max(2147483646),
  request_key: z.uuid(),
});
export function inventoryTime(value: string | null | undefined) {
  return value
    ? new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(value)) + ' IST'
    : 'Not updated yet';
}
