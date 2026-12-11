import { useState } from 'react';
import { inventoryStatuses, inventoryLabels, type InventoryStatus } from './model';
import type { AvailabilityDraft, AvailabilitySaveResult } from './availability-editor';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './inventory-editor.module.css';
import { InventorySaveBar } from './inventory-save-bar';

export function AvailabilitySaveBar({
  selectedCount,
  hiddenSelectedCount,
  changes,
  labels,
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
  hiddenSelectedCount: number;
  changes: AvailabilityDraft[];
  labels: Map<string, string>;
  pending: boolean;
  conflict: boolean;
  notice: AvailabilitySaveResult | null;
  onApply: (status: InventoryStatus) => void;
  onClearSelection: () => void;
  onDiscard: () => void;
  onSave: () => void;
  onDismiss: () => void;
}) {
  const [bulkStatus, setBulkStatus] = useState<InventoryStatus | ''>('');
  return (
    <InventorySaveBar label="Availability changes">
      {selectedCount > 0 && (
        <div className={styles.bulkRow}>
          <span>
            <strong>{selectedCount} selected</strong>
            {hiddenSelectedCount > 0 && <small>{hiddenSelectedCount} outside this filter</small>}
          </span>
          <label className={styles.bulkSelect}>
            <span className={styles.visuallyHidden}>Status for selected plots</span>
            <select
              value={bulkStatus}
              disabled={pending}
              onChange={(event) => setBulkStatus(event.target.value as InventoryStatus | '')}
            >
              <option value="">Change status…</option>
              {inventoryStatuses.map((status) => (
                <option key={status} value={status}>
                  {inventoryLabels[status]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={workspace.secondaryButton}
            disabled={pending || !bulkStatus}
            onClick={() => {
              if (bulkStatus) {
                onApply(bulkStatus);
                setBulkStatus('');
              }
            }}
          >
            Apply to {selectedCount}
          </button>
          <button
            type="button"
            className={styles.textButton}
            disabled={pending}
            onClick={onClearSelection}
          >
            Clear selection
          </button>
        </div>
      )}
      {changes.length > 0 && (
        <details className={styles.review}>
          <summary>
            Review {changes.length} unsaved {changes.length === 1 ? 'change' : 'changes'}
          </summary>
          <ul>
            {changes.map((change) => (
              <li key={change.plot_id}>
                <strong>Plot {labels.get(change.plot_id)}</strong>
                <span>
                  {inventoryLabels[change.before]} → {inventoryLabels[change.status]}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {notice?.message && (
        <div className={styles.feedback} data-error={notice.status === 'error'}>
          <p role={notice.status === 'error' ? 'alert' : 'status'}>{notice.message}</p>
          <button
            type="button"
            className={styles.textButton}
            onClick={onDismiss}
            aria-label="Dismiss save message"
          >
            ×
          </button>
        </div>
      )}
      {changes.length > 0 && (
        <div className={styles.saveActions}>
          <button
            type="button"
            className={styles.textButton}
            disabled={pending}
            onClick={onDiscard}
          >
            Discard changes
          </button>
          <button
            type="button"
            className={workspace.primaryButton}
            disabled={pending || conflict}
            onClick={onSave}
          >
            {pending
              ? 'Saving…'
              : `Save ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}`}
          </button>
        </div>
      )}
      {conflict && (
        <p className={styles.conflictHelp} role="alert">
          Undo the marked drafts to review the latest saved statuses, then make your choices again.
        </p>
      )}
    </InventorySaveBar>
  );
}
