import type { PlotPrice } from '@/lib/supabase/database.types';
import type { InventoryPlot } from './plot-summary';
import { priceBases, priceBasisLabels, priceText, type PriceChange } from './pricing-model';
import type { PriceDraft } from './pricing-editor';
import { inventoryTime } from './model';
import styles from './inventory-editor.module.css';
import prices from './pricing.module.css';

export function PricingRow({
  plot,
  saved,
  draft,
  editable,
  selected,
  pending,
  dirty,
  error,
  onSelect,
  onChange,
  onUndo,
}: {
  plot: InventoryPlot;
  saved?: PlotPrice;
  draft?: PriceDraft;
  editable: boolean;
  selected: boolean;
  pending: boolean;
  dirty: boolean;
  error?: string;
  onSelect: () => void;
  onChange: (amount: string, basis: PriceChange['basis']) => void;
  onUndo: () => void;
}) {
  const conflict = Boolean(dirty && draft && draft.version !== (saved?.version ?? 0));
  const amount =
    draft?.amount ?? (saved?.amount_paise == null ? '' : (saved.amount_paise / 100).toFixed(2));
  const basis = draft?.basis ?? saved?.basis ?? 'total';
  return (
    <li
      className={`${styles.row} ${prices.row}`}
      data-selected={selected}
      data-dirty={dirty}
      data-conflict={conflict}
    >
      <div className={prices.heading}>
        {editable && (
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={selected}
              disabled={pending}
              onChange={onSelect}
              aria-label={`Select plot ${plot.label}`}
            />
          </label>
        )}
        <div className={styles.plotIdentity}>
          <strong>Plot {plot.label}</strong>
          <small>
            {plot.source_area === null
              ? 'Area not supplied'
              : `${plot.source_area.toLocaleString('en-IN')} ${{ sq_ft: 'sq ft', sq_yd: 'sq yd', sq_m: 'm²' }[plot.area_unit]}`}
          </small>
        </div>
        <small className={prices.saved}>Saved: {priceText(saved)}</small>
      </div>
      {editable && (
        <div className={prices.fields}>
          <label>
            Amount · INR
            <input
              aria-label={`Price for plot ${plot.label} in INR`}
              inputMode="decimal"
              autoComplete="off"
              value={amount}
              placeholder="Price on request"
              disabled={pending || conflict}
              onChange={(event) => onChange(event.target.value, basis)}
              aria-invalid={Boolean(error)}
            />
          </label>
          <label>
            Price unit
            <select
              aria-label={`Price unit for plot ${plot.label}`}
              value={basis}
              disabled={pending || conflict}
              onChange={(event) => onChange(amount, event.target.value as PriceChange['basis'])}
            >
              {priceBases.map((value) => (
                <option key={value} value={value}>
                  {priceBasisLabels[value]}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {error && (
        <p className={prices.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.rowMeta}>
        <details>
          <summary>Details</summary>
          <p>Last saved: {inventoryTime(saved?.updated_at)}</p>
          {plot.kind === 'group' && (
            <p>This is one combined parcel. A total price applies to the whole parcel.</p>
          )}
          <p>Indicative asking price. Taxes and other charges may apply.</p>
        </details>
        {dirty && (
          <div className={styles.draftNote}>
            <span>{conflict ? 'Team update · undo to review' : 'Unsaved'}</span>
            <button
              type="button"
              disabled={pending}
              onClick={onUndo}
              aria-label={`Undo price for plot ${plot.label}`}
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
