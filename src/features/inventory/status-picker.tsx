import type { InventoryStatus } from './model';
import { inventoryColors, inventoryLabels, inventoryStatuses } from './model';
import styles from './inventory.module.css';

/** Native radios retain keyboard navigation and submit one explicit status. */
export function StatusPicker({ value, disabled }: { value: InventoryStatus; disabled: boolean }) {
  return (
    <fieldset className={styles.statusPicker} disabled={disabled}>
      <legend>Availability</legend>
      {inventoryStatuses.map((status) => (
        <label key={status}>
          <input type="radio" name="status" value={status} defaultChecked={value === status} />
          <i style={{ background: inventoryColors[status] }} aria-hidden="true" />
          <span>{inventoryLabels[status]}</span>
        </label>
      ))}
    </fieldset>
  );
}
