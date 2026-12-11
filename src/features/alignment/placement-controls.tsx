'use client';
import { useState } from 'react';
import type { PlacementTransform } from './visual-model';
import { nudgePlacement } from './placement-tools';
import { NumericAdjustment } from './numeric-adjustment';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './visual-editor.module.css';

export function PlacementControls({
  transform,
  disabled,
  opacity,
  onOpacity,
  onChange,
  canUndo,
  onUndo,
  warning,
  locked,
  onLock,
  outlineOnly,
  onOutlineOnly,
}: {
  transform: PlacementTransform | null;
  disabled: boolean;
  opacity: number;
  onOpacity: (value: number) => void;
  onChange: (value: PlacementTransform) => void;
  canUndo: boolean;
  onUndo: () => void;
  warning: string;
  locked: boolean;
  onLock: (locked: boolean) => void;
  outlineOnly: boolean;
  onOutlineOnly: (value: boolean) => void;
}) {
  const [step, setStep] = useState('0.5');
  return (
    <section className={workspace.panel}>
      <span className={workspace.eyebrow}>2 · POSITION THE LAYOUT</span>
      <h2>Move, rotate and resize</h2>
      <p>
        {locked
          ? 'Placement is locked. You can explore the map without moving the layout.'
          : 'Drag the small move handle or use precise adjustments. Save and lock when ready.'}
      </p>
      <button
        type="button"
        className={workspace.secondaryButton}
        disabled={disabled || !transform}
        aria-pressed={locked}
        onClick={() => onLock(!locked)}
      >
        {locked ? 'Unlock placement to edit' : 'Lock placement'}
      </button>
      <fieldset disabled={!transform || disabled || locked} className={styles.adjustments}>
        <legend className={styles.srOnly}>Layout adjustment controls</legend>
        <label className={workspace.field}>
          Rotation · {transform?.rotation.toFixed(2) ?? 0}° clockwise
          <input
            aria-label="Layout rotation"
            type="range"
            min={-180}
            max={180}
            step={0.1}
            value={transform?.rotation ?? 0}
            onChange={(e) =>
              transform && onChange({ ...transform, rotation: Number(e.target.value) })
            }
          />
        </label>
        <div className={styles.buttons}>
          {[-5, -0.1, 0.1, 5].map((angle) => (
            <button
              type="button"
              key={angle}
              className={workspace.secondaryButton}
              onClick={() =>
                transform &&
                onChange({
                  ...transform,
                  rotation: ((transform.rotation + angle + 540) % 360) - 180,
                })
              }
            >
              {angle > 0 ? '+' : ''}
              {angle}°
            </button>
          ))}
        </div>
        <div className={styles.numericGrid}>
          <NumericAdjustment
            label="Rotation (degrees)"
            min={-180}
            max={180}
            value={transform?.rotation ?? 0}
            onChange={(rotation) => transform && onChange({ ...transform, rotation })}
          />
          <NumericAdjustment
            label="Drawing span (m)"
            min={10}
            max={2000}
            value={transform?.span_metres ?? 200}
            onChange={(span_metres) => transform && onChange({ ...transform, span_metres })}
          />
        </div>
        <label className={workspace.field}>
          Size · longest drawing axis {transform?.span_metres.toFixed(2) ?? 200} m
          <input
            aria-label="Layout size"
            type="range"
            min={10}
            max={2000}
            step={1}
            value={transform?.span_metres ?? 200}
            onChange={(e) =>
              transform && onChange({ ...transform, span_metres: Number(e.target.value) })
            }
          />
        </label>
        <div className={styles.buttons}>
          {[0.95, 1.05].map((factor) => (
            <button
              type="button"
              className={workspace.secondaryButton}
              key={factor}
              onClick={() =>
                transform &&
                onChange({
                  ...transform,
                  span_metres: Math.max(10, Math.min(2000, transform.span_metres * factor)),
                })
              }
            >
              {factor < 1 ? '−5% size' : '+5% size'}
            </button>
          ))}
          <button
            type="button"
            className={workspace.secondaryButton}
            disabled={!canUndo}
            onClick={onUndo}
          >
            Undo adjustment
          </button>
        </div>
        <label className={workspace.field}>
          Move step (m)
          <select value={step} onChange={(e) => setStep(e.target.value)}>
            {['0.1', '0.5', '1', '5'].map((s) => (
              <option key={s} value={s}>
                {s} m
              </option>
            ))}
          </select>
        </label>
        <div className={styles.buttons}>
          {[
            { label: 'North', east: 0, north: 1 },
            { label: 'South', east: 0, north: -1 },
            { label: 'West', east: -1, north: 0 },
            { label: 'East', east: 1, north: 0 },
          ].map((direction) => (
            <button
              type="button"
              key={direction.label}
              className={workspace.secondaryButton}
              onClick={() => {
                if (!transform) return;
                try {
                  onChange(
                    nudgePlacement(
                      transform,
                      direction.east * Number(step),
                      direction.north * Number(step),
                    ),
                  );
                } catch {
                  /* Bounds are also enforced by the editor. */
                }
              }}
            >
              {direction.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={disabled} className={styles.adjustments}>
        <legend className={styles.srOnly}>Layout display controls</legend>
        <label className={workspace.field}>
          Layout opacity · {Math.round(opacity * 100)}%
          <input
            aria-label="Layout opacity"
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => onOpacity(Number(e.target.value))}
          />
        </label>
        <label className={workspace.checkField}>
          <input
            type="checkbox"
            checked={outlineOnly}
            onChange={(e) => onOutlineOnly(e.target.checked)}
          />
          Show outlines only
        </label>
      </fieldset>
      <p className={workspace.help}>
        Drawing size includes roads and amenities. A matching outer rectangle alone cannot confirm
        the phase boundary. Source dimensions and saleable areas remain unchanged.
      </p>
      {warning && (
        <p className={workspace.error} role="alert">
          {warning}
        </p>
      )}
    </section>
  );
}
