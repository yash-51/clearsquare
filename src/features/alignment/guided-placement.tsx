'use client';
import { useState } from 'react';
import type { PreparedLayout } from '@/features/layouts/validation';
import {
  matchingPointsSchema,
  pointLabels,
  type MatchingPoints,
  type PlanReference,
} from './model';
import { fitVisualPlacement } from './placement-tools';
import type { PlacementTransform } from './visual-model';
import { PlanCornerPicker } from './plan-corner-picker';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './visual-editor.module.css';

export type VisualMatch = { reference: PlanReference | null; longitude: string; latitude: string };
export const emptyMatches = (): VisualMatch[] =>
  pointLabels.map(() => ({ reference: null, longitude: '', latitude: '' }));
export type SitePick = { index: number; label: string };

export function GuidedPlacement({
  layout,
  entries,
  onEntries,
  picking,
  onPick,
  disabled,
  mapReady,
  onApply,
}: {
  layout: PreparedLayout;
  entries: VisualMatch[];
  onEntries: (entries: VisualMatch[]) => void;
  picking: SitePick | null;
  onPick: (pick: SitePick | null) => void;
  disabled: boolean;
  mapReady: boolean;
  onApply: (transform: PlacementTransform, note: string) => void;
}) {
  const [active, setActive] = useState(0);
  const [tolerance, setTolerance] = useState('3');
  const update = (patch: Partial<VisualMatch>) =>
    onEntries(entries.map((p, i) => (i === active ? { ...p, ...patch } : p)));
  const parsed = matchingPointsSchema.safeParse(
    entries.map((p) => ({
      reference: p.reference,
      longitude: p.longitude.trim() ? Number(p.longitude) : null,
      latitude: p.latitude.trim() ? Number(p.latitude) : null,
    })),
  );
  let fit: ReturnType<typeof fitVisualPlacement> | null = null,
    error = '';
  if (parsed.success && Number(tolerance) > 0 && Number(tolerance) <= 20) {
    try {
      fit = fitVisualPlacement(layout, parsed.data, Number(tolerance));
    } catch (e) {
      error = e instanceof Error ? e.message : 'Check the matching corners.';
    }
  }
  function summary(points: MatchingPoints, result: NonNullable<typeof fit>) {
    return `Visual corner fit (operator estimate, not survey): ${points.map((p, i) => `${pointLabels[i]}=${p.reference.collection}/${p.reference.key} corner ${p.reference.vertex + 1} at ${p.latitude.toFixed(7)},${p.longitude.toFixed(7)}`).join('; ')}. A/B/C RMS ${result.controlRmsMetres.toFixed(2)} m; withheld check D ${result.checkMetres.toFixed(2)} m; review threshold ${result.toleranceMetres} m. Applied ${result.transform.rotation.toFixed(3)}° clockwise, ${result.transform.span_metres.toFixed(3)} m drawing span.`;
  }
  return (
    <section className={workspace.panel}>
      <details
        onToggle={(e) => {
          if (!e.currentTarget.open) onPick(null);
        }}
      >
        <summary className={styles.toolSummary}>Match plan corners to the site</summary>
        <p>
          Choose the same physical corner on the source plan and on the map. A, B and C fit the
          whole layout; D checks the result without moving it. Spread points across the full phase,
          including its far end.
        </p>
        <div className={styles.buttons} role="group" aria-label="Matching point">
          {pointLabels.map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={active === i}
              className={active === i ? workspace.primaryButton : workspace.secondaryButton}
              disabled={disabled}
              onClick={() => {
                setActive(i);
                onPick(null);
              }}
            >
              {label}
              {i === 3 ? ' · check' : ''}
              {entries[i].reference && entries[i].latitude && entries[i].longitude ? ' ✓' : ''}
            </button>
          ))}
        </div>
        <p className={workspace.help}>1. Select source corner {pointLabels[active]}.</p>
        <PlanCornerPicker
          layout={layout}
          value={entries[active].reference}
          disabled={disabled}
          onChange={(reference) => update({ reference })}
          markers={entries.flatMap((p, i) =>
            p.reference ? [{ label: pointLabels[i], reference: p.reference }] : [],
          )}
        />
        <p className={workspace.help}>
          2. Set the corresponding site position from your knowledge of the site. Map picks are
          approximate.
        </p>
        <button
          type="button"
          className={workspace.secondaryButton}
          disabled={disabled || !mapReady || !entries[active].reference}
          aria-pressed={picking?.index === active}
          onClick={() =>
            onPick(picking?.index === active ? null : { index: active, label: pointLabels[active] })
          }
        >
          {picking?.index === active
            ? `Cancel picking ${pointLabels[active]}`
            : `Pick ${pointLabels[active]} on the map`}
        </button>
        {!mapReady && <p className={workspace.help}>Open the satellite view first.</p>}
        <div className={styles.numericGrid}>
          <label className={workspace.field}>
            Latitude {pointLabels[active]}
            <input
              type="number"
              step="any"
              min={-75}
              max={75}
              disabled={disabled}
              value={entries[active].latitude}
              onChange={(e) => update({ latitude: e.target.value })}
            />
          </label>
          <label className={workspace.field}>
            Longitude {pointLabels[active]}
            <input
              type="number"
              step="any"
              min={-179.9}
              max={179.9}
              disabled={disabled}
              value={entries[active].longitude}
              onChange={(e) => update({ longitude: e.target.value })}
            />
          </label>
        </div>
        <label className={workspace.field}>
          Visual review threshold (m)
          <input
            type="number"
            min={0.1}
            max={20}
            step={0.1}
            value={tolerance}
            disabled={disabled}
            onChange={(e) => setTolerance(e.target.value)}
          />
        </label>
        <p className={workspace.help}>
          This threshold flags mismatched corners. It does not establish position accuracy. Match
          entries remain in this session; applying includes their values in the draft notes.
        </p>
        {error && (
          <p className={workspace.error} role="alert">
            {error}
          </p>
        )}
        {fit && (
          <div className={fit.withinTolerance ? workspace.notice : workspace.error} role="status">
            <strong>
              {fit.withinTolerance
                ? 'Corners agree within the review threshold'
                : 'Corners disagree — review the phase and source dimensions'}
            </strong>
            <p>
              A/B/C fit error: {fit.controlRmsMetres.toFixed(2)} m RMS. Check D:{' '}
              {fit.checkMetres.toFixed(2)} m.
            </p>
            <p>
              Individual errors:{' '}
              {fit.residuals.map((r, i) => `${pointLabels[i]} ${r.toFixed(2)} m`).join(' · ')}.
            </p>
            <p>
              Suggested span {fit.transform.span_metres.toFixed(2)} m · rotation{' '}
              {fit.transform.rotation.toFixed(2)}° clockwise.
            </p>
          </div>
        )}
        <button
          type="button"
          className={workspace.primaryButton}
          disabled={disabled || !fit?.withinTolerance || !parsed.success}
          onClick={() => {
            if (fit?.withinTolerance && parsed.success) {
              onPick(null);
              onApply(fit.transform, summary(parsed.data, fit));
            }
          }}
        >
          Apply matching-point fit
        </button>
      </details>
    </section>
  );
}
