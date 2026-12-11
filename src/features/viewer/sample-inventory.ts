import type { InventoryStatus } from '@/features/inventory/model';
import type { ViewerData } from './model';

const sampleStatuses: InventoryStatus[] = [
  'available',
  'available',
  'hold',
  'unknown',
  'sold',
  'available',
  'sold',
];

/** Presentation-only examples. Never persisted or used by the inventory editor. */
export function previewInventory(
  data: ViewerData,
  environment: string,
  requested: boolean,
): ViewerData {
  // Old demo links must never mask inventory or prices entered by the developer.
  const hasSavedInventory = data.plots.some(
    (plot) => plot.inventoryUpdatedAt || plot.priceUpdatedAt || plot.status !== 'unknown',
  );
  if (environment !== 'development' || !requested || hasSavedInventory) return data;
  return {
    ...data,
    sampleInventory: true,
    plots: data.plots.map((plot, index) => ({
      ...plot,
      status: sampleStatuses[index % sampleStatuses.length],
      askingPrice: `Example ₹${18 + (index % 6) * 2}.5 lakh · total`,
      inventoryUpdatedAt: null,
    })),
  };
}
