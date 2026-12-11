import type { PlotPrice } from '@/lib/supabase/database.types';
import { rupeesToPaise, type PriceChange } from './pricing-model';
export type PriceDraft = {
  amount: string;
  basis: PriceChange['basis'];
  version: number;
  before: { amount_paise: number | null; basis: PriceChange['basis'] };
};
export type PriceDrafts = Record<string, PriceDraft>;
export function latestPrices(rows: PlotPrice[], acknowledged: PlotPrice[] = []) {
  const result = new Map<string, PlotPrice>();
  for (const row of [...rows, ...acknowledged])
    if ((result.get(row.plot_id)?.version ?? -1) < row.version) result.set(row.plot_id, row);
  return result;
}
export function priceDraftChanged(draft: PriceDraft) {
  try {
    return (
      rupeesToPaise(draft.amount) !== draft.before.amount_paise ||
      draft.basis !== draft.before.basis
    );
  } catch {
    return true;
  }
}
export function stagePrice(
  drafts: PriceDrafts,
  id: string,
  amount: string,
  basis: PriceChange['basis'],
  saved?: PlotPrice,
  version?: number,
) {
  let previous: PriceDraft | undefined = drafts[id];
  // Importing a CSV explicitly replaces that row's draft and reviews against
  // the current saved amount, while retaining the version supplied by the file.
  if (version !== undefined) previous = undefined;
  if (previous && !priceDraftChanged(previous) && previous.version !== (saved?.version ?? 0))
    previous = undefined;
  return {
    ...drafts,
    [id]: {
      amount,
      basis,
      version: version ?? previous?.version ?? saved?.version ?? 0,
      before: previous?.before ?? {
        amount_paise: saved?.amount_paise ?? null,
        basis: saved?.basis ?? 'total',
      },
    },
  };
}
export function priceDraftChanges(drafts: PriceDrafts) {
  const changes: PriceChange[] = [],
    errors: Record<string, string> = {};
  for (const [plot_id, draft] of Object.entries(drafts)) {
    if (!priceDraftChanged(draft)) continue;
    try {
      changes.push({
        plot_id,
        amount_paise: rupeesToPaise(draft.amount),
        basis: draft.basis,
        version: draft.version,
      });
    } catch (error) {
      errors[plot_id] = (error as Error).message;
    }
  }
  return { changes, errors };
}
