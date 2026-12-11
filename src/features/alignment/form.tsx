'use client';
import { useActionState, useMemo, useRef, useState } from 'react';
import type { PreparedLayout } from '@/features/layouts/validation';
import { polygonCentroid } from '@/lib/geometry';
import {
  alignmentEvidenceSchema,
  fitAlignment,
  pointLabels,
  type AlignmentDraft,
  type AlignmentEvidence,
  type AlignmentFit,
  type PlanReference,
} from './model';
import { saveAlignment, type AlignmentState } from './actions';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './alignment.module.css';

type Entry = { feature: string; vertex: string; latitude: string; longitude: string };
const initialState: AlignmentState = { status: 'idle', message: '' };
export function FitReport({ fit }: { fit: AlignmentFit }) {
  return (
    <section
      className={fit.withinTolerance ? workspace.notice : workspace.error}
      aria-label="Alignment fit diagnostics"
    >
      <strong>
        {fit.withinTolerance
          ? 'Fit is within the draft tolerance'
          : 'Fit needs correction or a review of coordinate accuracy'}
      </strong>
      <p>
        A/B/C fit error: {fit.controlRmsMetres.toFixed(2)} m RMS. Independent check D:{' '}
        {fit.checkMetres.toFixed(2)} m.
      </p>
      <p>
        Tolerance: {fit.toleranceMetres.toFixed(2)} m (twice the stated coordinate accuracy, minimum
        1 m). A passing check does not approve placement or establish survey accuracy.
      </p>
      <p>
        Uniform scale: {fit.metresPerPlanUnit.toFixed(4)} m per plan unit. Rotation:{' '}
        {fit.rotationDegrees.toFixed(1)}°. Source plot areas are unchanged.
      </p>
    </section>
  );
}
export function AlignmentForm({
  projectId,
  revisionId,
  layout,
  saved,
  expectedDraftId,
  requestKey,
}: {
  projectId: string;
  revisionId: string;
  layout: PreparedLayout;
  saved: (Omit<AlignmentDraft, 'evidence'> & { evidence: AlignmentEvidence }) | null;
  expectedDraftId: string | null;
  requestKey: string;
}) {
  const features = useMemo(
    () => [
      ...layout.features.map((f) => ({ ...f, collection: 'features' as const })),
      ...layout.plots.map((f) => ({ ...f, collection: 'plots' as const })),
    ],
    [layout],
  );
  const [entries, setEntries] = useState<Entry[]>(() =>
    pointLabels.map((_, i) => {
      const point = saved?.evidence.points[i];
      return {
        feature: point ? `${point.reference.collection}:${point.reference.key}` : '',
        vertex: point ? String(point.reference.vertex) : '',
        latitude: point ? String(point.latitude) : '',
        longitude: point ? String(point.longitude) : '',
      };
    }),
  );
  const [source, setSource] = useState<AlignmentEvidence['source']>(
    saved?.evidence.source ?? 'survey',
  );
  const [sourceNote, setSourceNote] = useState(saved?.evidence.source_note ?? '');
  const [phaseNote, setPhaseNote] = useState(saved?.evidence.phase_note ?? '');
  const [accuracy, setAccuracy] = useState(saved ? String(saved.evidence.accuracy_metres) : '');
  const [confirmed, setConfirmed] = useState(false);
  const [active, setActive] = useState(0);
  const [key, setKey] = useState(requestKey);
  const [state, action, pending] = useActionState(saveAlignment, initialState);
  const svg = useRef<SVGSVGElement>(null);
  const dirty = () => setKey(crypto.randomUUID());
  function update(index: number, patch: Partial<Entry>) {
    dirty();
    setEntries((values) => values.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  }
  const reference = (entry: Entry): PlanReference | null => {
    const [collection, key] = entry.feature.split(':');
    return (collection === 'plots' || collection === 'features') && key && entry.vertex !== ''
      ? { collection, key, vertex: Number(entry.vertex) }
      : null;
  };
  const evidence = {
    format: 'apexplot-alignment-v1',
    source,
    source_note: sourceNote,
    phase_note: phaseNote,
    accuracy_metres: Number(accuracy),
    independent_coordinates: confirmed,
    points: entries.map((p) => ({
      reference: reference(p),
      latitude: p.latitude.trim() ? Number(p.latitude) : null,
      longitude: p.longitude.trim() ? Number(p.longitude) : null,
    })),
  };
  const parsed = alignmentEvidenceSchema.safeParse(evidence);
  let fit: AlignmentFit | null = null,
    fitError = '';
  if (parsed.success) {
    try {
      fit = fitAlignment(layout, parsed.data);
    } catch (error) {
      fitError = error instanceof Error ? error.message : 'Check the control points.';
    }
  }
  const point = (p: [number, number]): [number, number] => [
    p[0],
    layout.y_axis === 'up' ? -p[1] : p[1],
  ];
  const extent = useMemo(() => {
    const points = features.flatMap((f) => f.ring.map(point)),
      xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const x = Math.min(...xs),
      y = Math.min(...ys),
      width = Math.max(1, Math.max(...xs) - x),
      height = Math.max(1, Math.max(...ys) - y);
    return { x: x - width * 0.05, y: y - height * 0.05, width: width * 1.1, height: height * 1.1 };
  }, [layout]);
  const size = Math.max(extent.width, extent.height) / 65;
  return (
    <form action={action} className={workspace.form} onReset={(e) => e.preventDefault()}>
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="revision_id" value={revisionId} />
      <input type="hidden" name="request_key" value={key} />
      <input type="hidden" name="expected_draft" value={state.savedId ?? expectedDraftId ?? ''} />
      <input type="hidden" name="evidence" value={JSON.stringify(evidence)} />
      <p>
        Select A, B and C to fit the plan. D is an independent check and never influences the fit.
        Select a point below, then tap its corner on the source plan or use the parcel/corner
        fields.
      </p>
      <div className={styles.pointTabs} role="group" aria-label="Point to place">
        {pointLabels.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={active === i}
            className={active === i ? workspace.primaryButton : workspace.secondaryButton}
            onClick={() => setActive(i)}
          >
            {label}
            {i === 3 ? ' · check' : ''}
          </button>
        ))}
      </div>
      <svg
        ref={svg}
        className={styles.plan}
        viewBox={`${extent.x} ${extent.y} ${extent.width} ${extent.height}`}
        role="img"
        aria-label="Source plan with selected alignment corners; parcel and corner fields provide keyboard selection"
        onClick={(event) => {
          if (pending || !svg.current) return;
          const matrix = svg.current.getScreenCTM();
          if (!matrix) return;
          let best: { feature: string; vertex: number; distance: number } | null = null;
          features.forEach((f) =>
            f.ring.slice(0, -1).forEach((p, vertex) => {
              const [x, y] = point(p),
                client = new DOMPoint(x, y).matrixTransform(matrix),
                distance = Math.hypot(client.x - event.clientX, client.y - event.clientY);
              if (!best || distance < best.distance)
                best = { feature: `${f.collection}:${f.key}`, vertex, distance };
            }),
          );
          const nearest = best as { feature: string; vertex: number; distance: number } | null;
          if (nearest && nearest.distance < 28)
            update(active, { feature: nearest.feature, vertex: String(nearest.vertex) });
        }}
      >
        {features.map((f) => (
          <polygon
            key={`${f.collection}:${f.key}`}
            points={f.ring.map((p) => point(p).join(',')).join(' ')}
            className={f.collection === 'plots' ? styles.parcel : styles.feature}
          >
            <title>{f.label}</title>
          </polygon>
        ))}
        {layout.plots.slice(0, 100).map((parcel) => {
          const [x, y] = point(polygonCentroid(parcel.ring));
          return (
            <text
              key={parcel.key}
              x={x}
              y={y}
              fontSize={size * 0.75}
              textAnchor="middle"
              dominantBaseline="central"
              className={styles.parcelLabel}
            >
              {parcel.label}
            </text>
          );
        })}
        {entries.map((entry, i) => {
          const f = features.find((f) => `${f.collection}:${f.key}` === entry.feature),
            p = f?.ring[Number(entry.vertex)];
          if (!p || entry.vertex === '') return null;
          const [x, y] = point(p);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={size} className={styles.marker} />
              <text
                x={x}
                y={y}
                fontSize={size * 1.25}
                textAnchor="middle"
                dominantBaseline="central"
                className={styles.markerLabel}
              >
                {pointLabels[i]}
              </text>
            </g>
          );
        })}
      </svg>
      <p className={workspace.help}>
        This is the supplied plan, not satellite imagery. Corner numbers follow each prepared
        polygon’s vertex order. For precise selection, use the fields below.
      </p>
      <fieldset disabled={pending} className={styles.fields}>
        {entries.map((entry, i) => {
          const feature = features.find((f) => `${f.collection}:${f.key}` === entry.feature);
          return (
            <fieldset key={i} className={styles.pointFields}>
              <legend>
                {pointLabels[i]} · {i === 3 ? 'Independent check' : 'Fit control'}
              </legend>
              <label className={workspace.field}>
                Parcel or feature
                <select
                  value={entry.feature}
                  required
                  onFocus={() => setActive(i)}
                  onChange={(e) => update(i, { feature: e.target.value, vertex: '' })}
                >
                  <option value="">Choose source shape</option>
                  {features.map((f) => (
                    <option key={`${f.collection}:${f.key}`} value={`${f.collection}:${f.key}`}>
                      {f.collection === 'plots' ? 'Plot' : 'Feature'} {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={workspace.field}>
                Corner
                <select
                  value={entry.vertex}
                  required
                  disabled={!feature}
                  onFocus={() => setActive(i)}
                  onChange={(e) => update(i, { vertex: e.target.value })}
                >
                  <option value="">Choose corner</option>
                  {feature?.ring.slice(0, -1).map((p, j) => (
                    <option key={j} value={j}>
                      Corner {j + 1} · {p.map((v) => Number(v.toFixed(2))).join(', ')}
                    </option>
                  ))}
                </select>
              </label>
              <label className={workspace.field}>
                Latitude
                <input
                  value={entry.latitude}
                  type="number"
                  min="-75"
                  max="75"
                  step="any"
                  inputMode="decimal"
                  required
                  onChange={(e) => update(i, { latitude: e.target.value })}
                />
              </label>
              <label className={workspace.field}>
                Longitude
                <input
                  value={entry.longitude}
                  type="number"
                  min="-179.9"
                  max="179.9"
                  step="any"
                  inputMode="decimal"
                  required
                  onChange={(e) => update(i, { longitude: e.target.value })}
                />
              </label>
            </fieldset>
          );
        })}
        <label className={workspace.field}>
          Coordinate source
          <select
            value={source}
            onChange={(e) => {
              dirty();
              setSource(e.target.value as AlignmentEvidence['source']);
            }}
          >
            <option value="survey">Survey control coordinates</option>
            <option value="georeferenced_cad">Georeferenced CAD</option>
            <option value="site_gps">Independent site GPS measurements</option>
          </select>
        </label>
        <label className={workspace.field}>
          Stated coordinate accuracy (metres)
          <input
            type="number"
            min="0.01"
            max="1000"
            step="any"
            inputMode="decimal"
            required
            value={accuracy}
            onChange={(e) => {
              dirty();
              setAccuracy(e.target.value);
            }}
          />
        </label>
        <label className={workspace.field}>
          Source and measurement notes
          <textarea
            minLength={10}
            maxLength={2000}
            required
            rows={3}
            value={sourceNote}
            onChange={(e) => {
              dirty();
              setSourceNote(e.target.value);
            }}
            placeholder="Survey reference/date, CAD coordinate system or how/when site GPS was measured"
          />
        </label>
        <label className={workspace.field}>
          Current phase and boundary notes
          <textarea
            minLength={10}
            maxLength={2000}
            required
            rows={3}
            value={phaseNote}
            onChange={(e) => {
              dirty();
              setPhaseNote(e.target.value);
            }}
            placeholder="Identify the included phase, excluded parcels and the entrance; record anything still uncertain"
          />
        </label>
        <label className={workspace.checkField}>
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={(e) => {
              dirty();
              setConfirmed(e.target.checked);
            }}
          />
          Coordinates come from the stated independent source, rather than tracing or copying
          satellite features.
        </label>
      </fieldset>
      {fit && <FitReport fit={fit} />}
      {fitError && (
        <p className={workspace.error} role="alert">
          {fitError}
        </p>
      )}
      {!parsed.success && (
        <p className={workspace.help}>
          Complete all four points and evidence fields to calculate fit diagnostics. No coordinates
          have been prefilled or inferred.
        </p>
      )}
      <button className={workspace.primaryButton} disabled={!fit || pending}>
        {pending ? 'Saving evidence…' : 'Save private alignment draft'}
      </button>
      <p className={workspace.help}>
        Saving retains evidence and history only. The plan stays geographically unapproved and the
        buyer viewer is unchanged.
      </p>
      {state.message && (
        <p
          className={state.status === 'error' ? workspace.error : workspace.notice}
          role={state.status === 'error' ? 'alert' : 'status'}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
