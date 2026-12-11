import type { PlotInventory, InventoryEvent } from '@/lib/supabase/database.types';
import type { InventoryPlot } from './plot-summary';
import {
  inventoryLabels,
  inventoryStatuses,
  inventoryColors,
  inventoryTime,
  type InventoryStatus,
} from './model';
import type { AvailabilityDraft } from './availability-editor';
import styles from './inventory-editor.module.css';

const units = { sq_ft: 'sq ft', sq_yd: 'sq yd', sq_m: 'm²' };
export function AvailabilityRow({
  plot,
  inventory,
  draft,
  selected,
  pending,
  events,
  onSelect,
  onStatus,
  onUndo,
}: {
  plot: InventoryPlot;
  inventory?: PlotInventory;
  draft?: AvailabilityDraft;
  selected: boolean;
  pending: boolean;
  events: InventoryEvent[];
  onSelect: () => void;
  onStatus: (status: InventoryStatus) => void;
  onUndo: () => void;
}) {
  const status = draft?.status ?? inventory?.status ?? 'unknown';
  const conflict = Boolean(draft && draft.version !== (inventory?.version ?? 0));
  return (
    <li
      className={styles.row}
      data-selected={selected}
      data-dirty={Boolean(draft)}
      data-conflict={conflict}
    >
      <div className={styles.rowMain}>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={selected}
            disabled={pending}
            onChange={onSelect}
            aria-label={`Select plot ${plot.label}`}
          />
        </label>
        <div className={styles.plotIdentity}>
          <strong>Plot {plot.label}</strong>
          <small>
            {plot.source_area === null
              ? 'Area not supplied'
              : `${plot.source_area.toLocaleString('en-IN')} ${units[plot.area_unit]}`}
          </small>
        </div>
        <label className={styles.statusSelect}>
          <i style={{ background: inventoryColors[status] }} aria-hidden="true" />
          <select
            aria-label={`Availability for plot ${plot.label}`}
            value={status}
            disabled={pending || conflict}
            onChange={(event) => onStatus(event.target.value as InventoryStatus)}
          >
            {inventoryStatuses.map((value) => (
              <option key={value} value={value}>
                {inventoryLabels[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.rowMeta}>
        <details>
          <summary>Details & history</summary>
          {plot.kind === 'group' && (
            <p>This is one combined parcel. Its status applies to the whole parcel.</p>
          )}
          <p>Last saved: {inventoryTime(inventory?.updated_at)}</p>
          {events.length ? (
            <ol>
              {events.slice(0, 10).map((event) => (
                <li key={event.id}>
                  {inventoryLabels[event.before_status]} → {inventoryLabels[event.after_status]}
                  <small>
                    {inventoryTime(event.created_at)} · Version {event.version}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p>No changes in the latest project history.</p>
          )}
        </details>
        {draft && (
          <div className={styles.draftNote}>
            <span>
              {conflict
                ? `Team update: ${inventoryLabels[inventory?.status ?? 'unknown']}. Undo to review.`
                : 'Unsaved'}
            </span>
            <button
              type="button"
              disabled={pending}
              onClick={onUndo}
              aria-label={`Undo change for plot ${plot.label}`}
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
