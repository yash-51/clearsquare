import { useState } from 'react';
import { InventorySaveBar } from './inventory-save-bar';
import {
  priceBases,
  priceBasisLabels,
  priceText,
  rupeesToPaise,
  type PriceChange,
} from './pricing-model';
import type { PriceDrafts } from './pricing-editor';
import type { PricingSaveResult } from './pricing-batch-actions';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './inventory-editor.module.css';
import prices from './pricing.module.css';

export function PricingSaveBar({
  selectedCount,
  hiddenSelected,
  changes,
  drafts,
  labels,
  errorCount,
  pending,
  conflict,
  notice,
  onApply,
  onClearSelection,
  onDiscard,
  onSave,
  onDismiss,
}: {
  selectedCount: number;
  hiddenSelected: number;
  changes: PriceChange[];
  drafts: PriceDrafts;
  labels: Map<string, string>;
  errorCount: number;
  pending: boolean;
  conflict: boolean;
  notice: PricingSaveResult | null;
  onApply: (amount: string, basis: PriceChange['basis']) => void;
  onClearSelection: () => void;
  onDiscard: () => void;
  onSave: () => void;
  onDismiss: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [basis, setBasis] = useState<PriceChange['basis'] | 'clear'>('total');
  const [error, setError] = useState('');
  function apply() {
    try {
      if (basis !== 'clear' && rupeesToPaise(amount) === null)
        throw new Error('Enter an amount or choose Price on request.');
      if (basis !== 'clear') rupeesToPaise(amount);
      onApply(basis === 'clear' ? '' : amount, basis === 'clear' ? 'total' : basis);
      setError('');
    } catch (error) {
      setError((error as Error).message);
    }
  }
  return (
    <InventorySaveBar label="Price changes">
      {selectedCount > 0 && (
        <>
          <div className={styles.bulkRow}>
            <span>
              <strong>{selectedCount} selected</strong>
              {hiddenSelected > 0 && <small>{hiddenSelected} outside this filter</small>}
            </span>
            <button
              type="button"
              className={styles.textButton}
              disabled={pending}
              onClick={onClearSelection}
            >
              Clear selection
            </button>
          </div>
          <div className={prices.bulkFields}>
            <label>
              Amount · INR
              <input
                aria-label="Bulk price in INR"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                disabled={pending || basis === 'clear'}
                placeholder={basis === 'clear' ? 'Amount cleared' : 'Enter amount'}
              />
            </label>
            <label>
              Price unit
              <select
                aria-label="Bulk price unit"
                value={basis}
                onChange={(event) => setBasis(event.target.value as typeof basis)}
                disabled={pending}
              >
                {priceBases.map((value) => (
                  <option key={value} value={value}>
                    {priceBasisLabels[value]}
                  </option>
                ))}
                <option value="clear">Price on request</option>
              </select>
            </label>
            <button
              type="button"
              className={workspace.secondaryButton}
              disabled={pending}
              onClick={apply}
            >
              Apply to {selectedCount}
            </button>
          </div>
          {error && (
            <p role="alert" className={prices.error}>
              {error}
            </p>
          )}
        </>
      )}
      {changes.length > 0 && (
        <details className={styles.review}>
          <summary>
            Review {changes.length} unsaved {changes.length === 1 ? 'price' : 'prices'}
          </summary>
          <ul>
            {changes.map((change) => (
              <li key={change.plot_id}>
                <strong>Plot {labels.get(change.plot_id)}</strong>
                <span>
                  {priceText(drafts[change.plot_id].before)} → {priceText(change)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {notice && (
        <div className={styles.feedback} data-error={notice.status === 'error'}>
          <p role={notice.status === 'error' ? 'alert' : 'status'}>{notice.message}</p>
          <button
            type="button"
            className={styles.textButton}
            aria-label="Dismiss price message"
            onClick={onDismiss}
          >
            ×
          </button>
        </div>
      )}
      {(changes.length > 0 || errorCount > 0) && (
        <div className={styles.saveActions}>
          <button
            type="button"
            className={styles.textButton}
            onClick={onDiscard}
            disabled={pending}
          >
            Discard changes
          </button>
          <button
            type="button"
            className={workspace.primaryButton}
            disabled={pending || errorCount > 0 || conflict || !changes.length}
            onClick={onSave}
          >
            {pending
              ? 'Saving…'
              : `Save ${changes.length} ${changes.length === 1 ? 'price' : 'prices'}`}
          </button>
        </div>
      )}
      {errorCount > 0 && (
        <p className={styles.conflictHelp} role="alert">
          Correct {errorCount} invalid {errorCount === 1 ? 'amount' : 'amounts'} before saving.
        </p>
      )}
      {conflict && (
        <p className={styles.conflictHelp} role="alert">
          Undo the marked drafts and review the latest saved prices before editing again.
        </p>
      )}
    </InventorySaveBar>
  );
}
