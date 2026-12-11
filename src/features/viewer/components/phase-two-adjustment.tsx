import { Move } from 'lucide-react';
import { nudgePlacement } from '@/features/alignment/placement-tools';
import type { usePhaseTwoAdjustment } from './use-phase-two-adjustment';
import { defaultPhaseTwoPlacement } from '../crystal-city-phase-two';
import styles from '../phase-two-adjustment.module.css';

export function PhaseTwoAdjustment({
  adjustment,
  onStart,
}: {
  adjustment: ReturnType<typeof usePhaseTwoAdjustment>;
  onStart: () => void;
}) {
  const { draft, setDraft, opacity, setOpacity, notice } = adjustment;
  if (!draft)
    return (
      <div className={styles.controls}>
        <button type="button" onClick={onStart}>
          <Move size={15} aria-hidden="true" /> Adjust Phase 2
        </button>
        {notice && <p role="status">{notice}</p>}
      </div>
    );
  return (
    <section className={`${styles.controls} ${styles.panel}`} aria-label="Phase 2 alignment">
      <h2>Adjust Phase 2</h2>
      <p>Drag the handle on the map. Use the arrows for 0.5 m steps.</p>
      <div className={styles.buttons}>
        {[
          { label: 'west', symbol: '←', east: -0.5, north: 0 },
          { label: 'north', symbol: '↑', east: 0, north: 0.5 },
          { label: 'south', symbol: '↓', east: 0, north: -0.5 },
          { label: 'east', symbol: '→', east: 0.5, north: 0 },
        ].map(({ label, symbol, east, north }) => (
          <button
            type="button"
            aria-label={`Move Phase 2 ${label}`}
            key={label}
            onClick={() => setDraft(nudgePlacement(draft, east, north))}
          >
            {symbol}
          </button>
        ))}
      </div>
      <label>
        Rotation <span>{draft.rotation.toFixed(1)}°</span>
        <input
          aria-label="Phase 2 rotation"
          type="range"
          min={-180}
          max={180}
          step={0.1}
          value={draft.rotation}
          onChange={(event) => setDraft({ ...draft, rotation: event.currentTarget.valueAsNumber })}
        />
      </label>
      <label>
        Width <span>{draft.span_metres.toFixed(1)} m</span>
        <input
          aria-label="Phase 2 width"
          type="range"
          min={40}
          max={250}
          step={0.5}
          value={draft.span_metres}
          onChange={(event) =>
            setDraft({ ...draft, span_metres: event.currentTarget.valueAsNumber })
          }
        />
      </label>
      <label>
        Opacity <span>{opacity}%</span>
        <input
          aria-label="Phase 2 opacity"
          type="range"
          min={0}
          max={90}
          value={opacity}
          onChange={(event) => setOpacity(event.currentTarget.valueAsNumber)}
        />
      </label>
      <div className={styles.buttons}>
        <button type="button" onClick={() => setDraft(defaultPhaseTwoPlacement)}>
          Reset
        </button>
        <button type="button" onClick={adjustment.copy}>
          Copy placement
        </button>
      </div>
      <details>
        <summary>Placement coordinates</summary>
        <textarea
          aria-label="Phase 2 placement values"
          readOnly
          value={JSON.stringify(draft, null, 2)}
        />
      </details>
      <div className={styles.buttons}>
        <button type="button" disabled={adjustment.pending} onClick={adjustment.cancel}>
          Cancel
        </button>
        <button
          type="button"
          className={styles.primary}
          disabled={adjustment.pending}
          onClick={adjustment.save}
        >
          {adjustment.pending ? 'Saving…' : adjustment.local ? 'Save placement' : 'Update live map'}
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
