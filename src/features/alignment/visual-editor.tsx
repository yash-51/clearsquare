'use client';
import dynamic from 'next/dynamic';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import type { PreparedLayout } from '@/features/layouts/validation';
import { LocationSearch } from '@/features/maps/components/location-search';
import { useSatellitePreview } from '@/features/maps/components/use-satellite-preview';
import type { PreviewBudget } from '@/features/maps/preview-model';
import { PREVIEW_SESSION_MINUTES } from '@/features/maps/preview-model';
import { saveVisualPlacement } from './visual-actions';
import type { AlignmentState } from './actions';
import {
  placeLayout,
  visualEvidenceSchema,
  type PlacementTransform,
  type VisualEvidence,
} from './visual-model';
import workspace from '@/features/dashboard/workspace.module.css';
import mapStyles from '@/features/maps/satellite.module.css';
import styles from './visual-editor.module.css';
import { PlacementControls } from './placement-controls';
import { GuidedPlacement, emptyMatches, type SitePick } from './guided-placement';
import { SizeCalibration } from './size-calibration';

const SatelliteMap = dynamic(() => import('@/features/maps/components/satellite-map'), {
  ssr: false,
  loading: () => <div className={mapStyles.loading}>Preparing placement map…</div>,
});
const initialSave: AlignmentState = { status: 'idle', message: '' };

export function VisualPlacementEditor({
  projectId,
  revisionId,
  layout,
  saved,
  expectedDraftId,
  requestKey,
  initialBudget,
  configured,
  initialFocus,
}: {
  projectId: string;
  revisionId: string;
  layout: PreparedLayout;
  saved: VisualEvidence | null;
  expectedDraftId: string | null;
  requestKey: string;
  initialBudget: PreviewBudget | null;
  configured: boolean;
  initialFocus: { latitude: number; longitude: number } | null;
}) {
  const {
    state,
    open,
    pending: opening,
    budget,
    setBudget,
    focus: mapFocus,
    markUnavailable,
    reopen,
  } = useSatellitePreview(initialBudget);
  const [result, save, saving] = useActionState(saveVisualPlacement, initialSave);
  const [transform, setTransform] = useState<PlacementTransform | null>(saved?.transform ?? null);
  const [opacity, setOpacity] = useState(0.7);
  const [phaseNote, setPhaseNote] = useState(saved?.phase_note ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [key, setKey] = useState(requestKey);
  const [expected, setExpected] = useState(expectedDraftId);
  const [baseline, setBaseline] = useState({
    transform: saved?.transform ?? null,
    phaseNote: saved?.phase_note ?? '',
  });
  const dirty =
    JSON.stringify(transform) !== JSON.stringify(baseline.transform) ||
    phaseNote !== baseline.phaseNote;
  const [locked, setLocked] = useState(Boolean(saved));
  const [outlineOnly, setOutlineOnly] = useState(false);
  const [matches, setMatches] = useState(emptyMatches);
  const [picking, setPicking] = useState<SitePick | null>(null);
  const [expanded, setExpanded] = useState(false);
  const editor = useRef<HTMLDivElement>(null);
  const openedSaved = useRef(false);
  const [history, setHistory] = useState<{ transform: PlacementTransform; phaseNote: string }[]>(
    [],
  );
  const [warning, setWarning] = useState('');
  const mapPanel = useRef<HTMLDivElement>(null);
  const busy = opening || saving;
  useEffect(() => {
    // One deliberate startup open, including under Strict Mode. No auto-retry on failure.
    if (openedSaved.current || !saved || !configured || !initialBudget?.enabled) return;
    openedSaved.current = true;
    const form = new FormData();
    form.set('latitude', String(saved.transform.latitude));
    form.set('longitude', String(saved.transform.longitude));
    open(form);
  }, [saved, configured, initialBudget?.enabled, open]);
  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty]);
  useEffect(() => {
    const update = () => setExpanded(document.fullscreenElement === editor.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  useEffect(() => {
    if (state.preview && window.matchMedia('(max-width: 1150px)').matches) {
      mapPanel.current?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  }, [state.preview]);
  useEffect(() => {
    if (result.status === 'success' && result.savedId && result.requestKey === key) {
      setExpected(result.savedId);
      setKey(crypto.randomUUID());
      setBaseline({ transform, phaseNote });
      setLocked(true);
      setPicking(null);
    }
  }, [result, key, transform, phaseNote]);
  function edit(next: PlacementTransform, record = true) {
    if (locked || busy) return;
    try {
      placeLayout(layout, next);
    } catch {
      setWarning('Keep the layout within the supported map area and size range.');
      return;
    }
    if (transform && record)
      setHistory((previous) => [...previous.slice(-29), { transform, phaseNote }]);
    setWarning('');
    setTransform(next);
    setConfirmed(false);
  }
  function applyTool(next: PlacementTransform, note: string) {
    if (locked || busy) return;
    const combined = `${phaseNote.trim()}\n\n${note}`.trim();
    if (combined.length > 2000) {
      setWarning(
        'Shorten the draft notes before adding this alignment record (2,000 character limit).',
      );
      return;
    }
    try {
      placeLayout(layout, next);
    } catch {
      setWarning('The suggested placement is outside supported bounds.');
      return;
    }
    edit(next);
    setPhaseNote(combined);
  }
  function locate(latitude: number, longitude: number) {
    const form = new FormData();
    form.set('latitude', String(latitude));
    form.set('longitude', String(longitude));
    open(form);
    // Searching changes the camera only. An existing placement is never silently moved.
    if (!transform) edit({ latitude, longitude, rotation: 0, span_metres: 200 });
  }
  const evidence = {
    format: 'apexplot-visual-placement-v1',
    source: 'operator_visual',
    approximate: true,
    transform,
    phase_note: phaseNote,
    confirmed,
  };
  const valid = visualEvidenceSchema.safeParse(evidence).success;
  const focus = transform ?? saved?.transform ?? initialFocus;
  const usage = budget;
  return (
    <div className={styles.editor} ref={editor}>
      <div className={styles.sidebar}>
        <section className={workspace.panel}>
          <span className={workspace.eyebrow}>1 · FIND THE SITE</span>
          <h2>{saved ? 'Your saved site' : 'Start with a nearby landmark'}</h2>
          <p>
            {saved
              ? 'The saved placement opens automatically. Search explores nearby places without moving the layout.'
              : 'Search the area, pan to your phase, then use Place to bring the prepared layout to the map centre.'}
          </p>
          {focus && (
            <button
              type="button"
              className={workspace.secondaryButton}
              disabled={busy || !configured || !usage?.enabled}
              onClick={() => locate(focus.latitude, focus.longitude)}
            >
              {transform ? 'Centre on layout' : 'Open project location'}
            </button>
          )}
          <LocationSearch
            latitude={String(focus?.latitude ?? '')}
            longitude={String(focus?.longitude ?? '')}
            disabled={busy || !configured || !usage?.enabled}
            onBudget={setBudget}
            onSelect={(location) => locate(location.latitude, location.longitude)}
          />
          {(opening || state.message) && (
            <p
              role={state.status === 'error' ? 'alert' : 'status'}
              className={state.status === 'error' ? workspace.error : workspace.help}
            >
              {opening
                ? 'Opening satellite view…'
                : state.status === 'success'
                  ? locked
                    ? 'Map ready. Placement locked at the saved site.'
                    : 'Map ready. Adjust the layout, then save and lock.'
                  : state.message}
            </p>
          )}
          <p className={workspace.help}>
            {usage
              ? `${usage.usage.tiles.used.toLocaleString('en-IN')} / ${usage.usage.tiles.limit.toLocaleString('en-IN')} image tiles in the last usage snapshot. Search has a separate daily allowance.`
              : 'Request controls unavailable.'}{' '}
            <a href="/dashboard/maps/preview">Map request controls</a>
          </p>
        </section>
        <PlacementControls
          transform={transform}
          disabled={busy}
          opacity={opacity}
          onOpacity={setOpacity}
          onChange={edit}
          canUndo={history.length > 0}
          onUndo={() => {
            const previous = history.at(-1);
            if (previous) {
              setTransform(previous.transform);
              setPhaseNote(previous.phaseNote);
              setHistory(history.slice(0, -1));
              setConfirmed(false);
            }
          }}
          warning={warning}
          locked={locked}
          onLock={(value) => {
            setLocked(value);
            setPicking(null);
          }}
          outlineOnly={outlineOnly}
          onOutlineOnly={setOutlineOnly}
        />
        <SizeCalibration
          layout={layout}
          disabled={busy}
          locked={locked}
          currentSpan={transform?.span_metres ?? null}
          onApply={(span, note) =>
            transform && applyTool({ ...transform, span_metres: span }, note)
          }
        />
        <GuidedPlacement
          layout={layout}
          entries={matches}
          onEntries={setMatches}
          picking={picking}
          disabled={busy || locked}
          mapReady={Boolean(state.preview)}
          onPick={(pick) => {
            setPicking(pick);
            if (pick && window.matchMedia('(max-width: 1150px)').matches)
              mapPanel.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
          }}
          onApply={applyTool}
        />
        <section className={workspace.panel}>
          <span className={workspace.eyebrow}>3 · SAVE A PRIVATE DRAFT</span>
          <form
            action={(form) => {
              if (!valid || !dirty) return;
              startTransition(() => save(form));
            }}
            className={workspace.form}
          >
            <input type="hidden" name="project_id" value={projectId} />
            <input type="hidden" name="revision_id" value={revisionId} />
            <input type="hidden" name="request_key" value={key} />
            <input type="hidden" name="expected_draft" value={expected ?? ''} />
            <input type="hidden" name="evidence" value={JSON.stringify(evidence)} />
            <label className={workspace.field}>
              Phase and entrance notes
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={phaseNote}
                disabled={saving}
                placeholder="Describe the current phase, which side has the entrance and anything still uncertain."
                onChange={(e) => {
                  setPhaseNote(e.target.value);
                  setConfirmed(false);
                }}
              />
            </label>
            <label className={workspace.checkField}>
              <input
                type="checkbox"
                checked={confirmed}
                required
                disabled={saving}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I have checked the phase and orientation. This is an approximate visual placement,
              pending verification.
            </label>
            <button className={workspace.primaryButton} disabled={!valid || !dirty || busy}>
              {saving ? 'Saving placement…' : 'Save and lock placement'}
            </button>
          </form>
          {result.message && (
            <p
              className={result.status === 'error' ? workspace.error : workspace.notice}
              role={result.status === 'error' ? 'alert' : 'status'}
            >
              {result.message}
            </p>
          )}
          <p className={workspace.help}>
            {dirty
              ? 'Unsaved changes — locking alone does not save them. Save before leaving. '
              : saved
                ? 'Saved placement loaded and protected on refresh. '
                : ''}
            No buyer publication or geographic approval happens here.
          </p>
        </section>
      </div>
      <div className={styles.mapPanel} ref={mapPanel}>
        <div className={styles.mapToolbar}>
          <span>
            {locked ? 'Placement locked' : dirty ? 'Editing · unsaved' : 'Placement unlocked'}
          </span>
          <button
            type="button"
            className={workspace.secondaryButton}
            onClick={async () => {
              try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else await editor.current?.requestFullscreen();
              } catch {
                setWarning(
                  'Full-screen mode is unavailable in this browser. Use the standard workspace.',
                );
              }
            }}
          >
            {expanded ? 'Exit full-screen' : 'Expand workspace'}
          </button>
        </div>
        {state.preview ? (
          <SatelliteMap
            key={state.preview.capability}
            preview={state.preview}
            focus={mapFocus}
            onUnavailable={markUnavailable}
            onReopen={reopen}
            reopening={opening}
            picking={picking?.label}
            onCancelPick={() => setPicking(null)}
            onPick={(longitude, latitude) => {
              if (!picking || locked || busy) return;
              setMatches((all) =>
                all.map((p, i) =>
                  i === picking.index
                    ? { ...p, longitude: longitude.toFixed(7), latitude: latitude.toFixed(7) }
                    : p,
                ),
              );
              setPicking(null);
            }}
            sitePoints={matches.flatMap((p, i) =>
              p.longitude.trim() &&
              p.latitude.trim() &&
              Number.isFinite(Number(p.longitude)) &&
              Number.isFinite(Number(p.latitude)) &&
              Math.abs(Number(p.latitude)) <= 75 &&
              Math.abs(Number(p.longitude)) <= 179.9
                ? [
                    {
                      label: ['A', 'B', 'C', 'D'][i],
                      longitude: Number(p.longitude),
                      latitude: Number(p.latitude),
                    },
                  ]
                : [],
            )}
            placement={
              transform
                ? {
                    layout,
                    transform,
                    opacity,
                    outlineOnly,
                    editable: !busy && !locked && !picking,
                    locked,
                    onMoveStart: () =>
                      setHistory((previous) => [...previous.slice(-29), { transform, phaseNote }]),
                    onMove: (longitude, latitude) =>
                      edit({ ...transform, longitude, latitude }, false),
                  }
                : undefined
            }
          />
        ) : (
          <section className={mapStyles.empty}>
            <span className={workspace.eyebrow}>VISUAL PLACEMENT</span>
            <h2>Your prepared plan, on the real map.</h2>
            <p>
              Open the saved location or search for a nearby place to begin. You do not need to
              redraw individual plots.
            </p>
          </section>
        )}
        <p className={workspace.help}>
          Approximate preview from your supplied plan and site knowledge. No surveyed accuracy is
          implied. Trees are illustrative landscaping. Save before leaving; the imagery session
          lasts up to {PREVIEW_SESSION_MINUTES} minutes.
        </p>
        <p className={workspace.help}>
          <a
            href="https://cloud.google.com/maps-platform/terms"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Maps terms
          </a>{' '}
          ·{' '}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
            Google privacy policy
          </a>
        </p>
      </div>
    </div>
  );
}
