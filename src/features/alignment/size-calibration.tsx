'use client';
import { useState } from 'react';
import type { PreparedLayout } from '@/features/layouts/validation';
import type { PlanReference } from './model';
import { calibratePlan } from './placement-tools';
import { PlanCornerPicker } from './plan-corner-picker';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './visual-editor.module.css';

type Dimension = {
  start: PlanReference | null;
  end: PlanReference | null;
  length: string;
  unit: 'feet' | 'metres';
};
export function SizeCalibration({
  layout,
  disabled,
  locked,
  currentSpan,
  onApply,
}: {
  layout: PreparedLayout;
  disabled: boolean;
  locked: boolean;
  currentSpan: number | null;
  onApply: (span: number, note: string) => void;
}) {
  const [dimensions, setDimensions] = useState<Dimension[]>([
    { start: null, end: null, length: '', unit: 'feet' },
    { start: null, end: null, length: '', unit: 'feet' },
  ]);
  const [active, setActive] = useState(0);
  const [endpoint, setEndpoint] = useState<'start' | 'end'>('start');
  const change = (patch: Partial<Dimension>) =>
    setDimensions((all) => all.map((d, i) => (i === active ? { ...d, ...patch } : d)));
  let result: ReturnType<typeof calibratePlan> | null = null,
    error = '';
  const [first, second] = dimensions;
  if (
    first.start &&
    first.end &&
    second.start &&
    second.end &&
    Number(first.length) > 0 &&
    Number(second.length) > 0
  ) {
    try {
      result = calibratePlan(layout, [
        { ...first, start: first.start, end: first.end, length: Number(first.length) },
        { ...second, start: second.start, end: second.end, length: Number(second.length) },
      ]);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Check the source dimensions.';
    }
  }
  return (
    <section className={workspace.panel}>
      <details>
        <summary className={styles.toolSummary}>Calibrate size from the source plan</summary>
        <p>
          Use two printed lengths in different directions, for example a 36 ft plot edge and its 25
          ft side. Select the exact endpoints for each. Roads and the access strip stay included in
          the full drawing extent.
        </p>
        <div className={styles.buttons} role="group" aria-label="Source dimension">
          {[0, 1].map((i) => (
            <button
              type="button"
              key={i}
              disabled={disabled}
              className={active === i ? workspace.primaryButton : workspace.secondaryButton}
              aria-pressed={active === i}
              onClick={() => {
                setActive(i);
                setEndpoint('start');
              }}
            >
              Dimension {i + 1}
            </button>
          ))}
        </div>
        <div className={styles.buttons} role="group" aria-label="Dimension endpoint">
          {(['start', 'end'] as const).map((end) => (
            <button
              type="button"
              key={end}
              disabled={disabled}
              className={endpoint === end ? workspace.primaryButton : workspace.secondaryButton}
              aria-pressed={endpoint === end}
              onClick={() => setEndpoint(end)}
            >
              {end === 'start' ? 'Start corner' : 'End corner'}
              {dimensions[active][end] ? ' ✓' : ''}
            </button>
          ))}
        </div>
        <PlanCornerPicker
          layout={layout}
          disabled={disabled}
          value={dimensions[active][endpoint]}
          onChange={(reference) => change({ [endpoint]: reference })}
          markers={dimensions.flatMap((d, i) =>
            (['start', 'end'] as const).flatMap((end) =>
              d[end]
                ? [{ label: `${i + 1}${end === 'start' ? 'a' : 'b'}`, reference: d[end] }]
                : [],
            ),
          )}
        />
        <div className={styles.numericGrid}>
          <label className={workspace.field}>
            Printed length {active + 1}
            <input
              type="number"
              min={0.01}
              max={10000}
              step="any"
              value={dimensions[active].length}
              disabled={disabled}
              onChange={(e) => change({ length: e.target.value })}
            />
          </label>
          <label className={workspace.field}>
            Unit
            <select
              disabled={disabled}
              value={dimensions[active].unit}
              onChange={(e) => change({ unit: e.target.value as Dimension['unit'] })}
            >
              <option value="feet">Feet</option>
              <option value="metres">Metres</option>
            </select>
          </label>
        </div>
        {error && (
          <p className={workspace.error} role="alert">
            {error}
          </p>
        )}
        {result && (
          <div className={result.consistent ? workspace.notice : workspace.error} role="status">
            <strong>
              {result.consistent
                ? 'Source dimensions agree within 2%'
                : 'Source dimensions need review'}
            </strong>
            <p>
              Each dimension suggests a full drawing span of{' '}
              {result.edgeSpans.map((n) => `${n.toFixed(2)} m`).join(' and ')}. Difference:{' '}
              {(result.disagreement * 100).toFixed(2)}%.
            </p>
            <p>
              Combined drawing size: {result.width.toFixed(2)} × {result.height.toFixed(2)} m. This
              includes the access road and is not the phase boundary.
            </p>
            {currentSpan !== null && (
              <p>
                Current span: {currentSpan.toFixed(2)} m. Proposed span: {result.span.toFixed(2)} m
                ({((result.span / currentSpan - 1) * 100).toFixed(2)}% change).
              </p>
            )}
          </div>
        )}
        <button
          type="button"
          className={workspace.primaryButton}
          disabled={disabled || locked || currentSpan === null || !result?.consistent}
          onClick={() => {
            if (disabled || locked || currentSpan === null || !result?.consistent) return;
            const description = dimensions
              .map(
                (d, i) =>
                  `dimension ${i + 1}: ${d.start?.collection}/${d.start?.key} corner ${(d.start?.vertex ?? 0) + 1} to ${d.end?.collection}/${d.end?.key} corner ${(d.end?.vertex ?? 0) + 1}, ${d.length} ${d.unit}`,
              )
              .join('; ');
            onApply(
              result.span,
              `Source-size calibration applied (${description}). Drawing span ${result.span.toFixed(3)} m; dimension disagreement ${(result.disagreement * 100).toFixed(2)}%. Position remains approximate.`,
            );
          }}
        >
          Apply calibrated size
        </button>
        <p className={workspace.help}>
          {locked &&
            'Placement is locked. You can compare dimensions; unlock to apply a size change. '}
          Only uniform scale changes. Position, rotation, plot shapes and supplied saleable areas
          are preserved. Dimension picks stay in this session; applying adds a record to the draft
          notes.
        </p>
      </details>
    </section>
  );
}
