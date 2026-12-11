'use client';
import dynamic from 'next/dynamic';
import { useActionState, useEffect, useRef, useState } from 'react';
import { RequestUsage } from './request-usage';
import { LocationSearch } from './location-search';
import { updateSatellitePreviewControls } from '../preview-actions';
import {
  PREVIEW_RADIUS_KM,
  PREVIEW_SESSION_MINUTES,
  type PreviewBudget,
  type SatelliteState,
} from '../preview-model';
import styles from '../satellite.module.css';
import { useSatellitePreview } from './use-satellite-preview';
import workspace from '@/features/dashboard/workspace.module.css';

const SatelliteMap = dynamic(() => import('./satellite-map'), {
  ssr: false,
  loading: () => <div className={styles.loading}>Preparing map controls…</div>,
});
const initial: SatelliteState = { status: 'idle', message: '' };
function Feedback({ state }: { state: SatelliteState }) {
  return state.message ? (
    <p
      role={state.status === 'error' ? 'alert' : 'status'}
      className={state.status === 'error' ? workspace.error : workspace.notice}
    >
      {state.message}
    </p>
  ) : null;
}
export function SatelliteWorkbench({
  initialBudget,
  configured,
}: {
  initialBudget: PreviewBudget | null;
  configured: boolean;
}) {
  const { state, open, pending, budget, setBudget, focus, markUnavailable, reopen } =
    useSatellitePreview(initialBudget);
  const [control, changeControl, changing] = useActionState(
    updateSatellitePreviewControls,
    initial,
  );
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const previewPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (control.budget) setBudget(control.budget);
  }, [control]);
  useEffect(() => {
    if (state.preview && window.matchMedia('(max-width: 1150px)').matches) {
      previewPanel.current?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  }, [state.preview]);
  return (
    <div className={styles.workbench}>
      <div className={styles.settings}>
        <section className={workspace.panel}>
          <h2>View a project location</h2>
          <p>
            <a href="/dashboard/projects">Place a project layout →</a> Open its validated revision
            and choose “Place layout on satellite map”.
          </p>
          <p>
            Find a place, address or nearby landmark, then choose a result to view it on the map.
            This sets the viewing location only.
          </p>
          <LocationSearch
            latitude={latitude}
            longitude={longitude}
            disabled={!configured || !budget?.enabled || pending || changing}
            onBudget={setBudget}
            onSelect={(result) => {
              setLatitude(String(result.latitude));
              setLongitude(String(result.longitude));
              const form = new FormData();
              form.set('latitude', String(result.latitude));
              form.set('longitude', String(result.longitude));
              open(form);
            }}
          />
          <details className={styles.coordinateDetails}>
            <summary>Enter coordinates manually</summary>
            <form action={open} className={workspace.form}>
              <div className={styles.coordinates}>
                <label className={workspace.field}>
                  Latitude
                  <input
                    name="latitude"
                    value={latitude}
                    onChange={(event) => setLatitude(event.target.value)}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="-75"
                    max="75"
                    required
                    placeholder="18.452715"
                  />
                </label>
                <label className={workspace.field}>
                  Longitude
                  <input
                    name="longitude"
                    value={longitude}
                    onChange={(event) => setLongitude(event.target.value)}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="-179.9"
                    max="179.9"
                    required
                    placeholder="73.953470"
                  />
                </label>
              </div>
              <button
                type="submit"
                className={workspace.primaryButton}
                disabled={!configured || !budget?.enabled || pending || changing}
              >
                {pending ? 'Checking imagery…' : 'Open satellite preview'}
              </button>
            </form>
          </details>
          {pending ? (
            <p className={workspace.notice} role="status">
              Opening satellite view…
            </p>
          ) : (
            <Feedback state={state} />
          )}
          <p className={workspace.help}>
            Explore roughly {PREVIEW_RADIUS_KM} km in each direction from the entered location. Zoom
            out to see the city and surrounding roads; Reset returns to the starting point. Each
            preview lasts up to {PREVIEW_SESSION_MINUTES} minutes. No layout or boundary is traced
            from imagery.
          </p>
        </section>
        <section className={workspace.panel}>
          <h2>Request controls</h2>
          {budget ? (
            <>
              <p>
                <strong>{budget.enabled ? 'Previews enabled' : 'Previews paused'}</strong>
              </p>
              <RequestUsage budget={budget} />
              <form action={changeControl} className={workspace.form}>
                <button
                  type="submit"
                  name="operation"
                  value={budget.enabled ? 'disable' : 'enable'}
                  className={workspace.secondaryButton}
                  disabled={changing || pending}
                >
                  {changing
                    ? 'Updating…'
                    : budget.enabled
                      ? 'Pause satellite previews'
                      : 'Enable private previews'}
                </button>
                <button
                  type="submit"
                  name="operation"
                  value="status"
                  className={workspace.textButton}
                  disabled={changing || pending}
                >
                  Refresh request usage
                </button>
              </form>
            </>
          ) : (
            <p className={workspace.error}>
              Request controls are unavailable. Apply migration 011 before using imagery.
            </p>
          )}
          <Feedback state={control} />
          <p className={workspace.help}>
            Limits persist in the database and reset daily at 00:00 UTC (05:30 IST). Attempts count
            even if Google rejects them. The counts are snapshots; use Refresh request usage after
            testing. One map view loads several tiles. Typing and layout edits do not submit place
            searches. Provider session creation is separate and is not included here. These controls
            do not limit direct use of the Google key or guarantee a ₹500 bill ceiling. Billing
            alerts remain separate.
          </p>
        </section>
      </div>
      <div className={styles.preview} ref={previewPanel}>
        {state.preview && budget?.enabled ? (
          <SatelliteMap
            key={state.preview.capability}
            preview={state.preview}
            focus={focus}
            onUnavailable={markUnavailable}
            onReopen={reopen}
            reopening={pending}
          />
        ) : (
          <section className={styles.empty}>
            <span className={workspace.eyebrow}>SATELLITE PREVIEW</span>
            <h2>Check the real surroundings.</h2>
            <p>
              Open a private viewing session to check the location, imagery clarity and map gestures
              before placing a project layout.
            </p>
            <p>
              The buyer’s standalone plan remains available while geographic placement is pending.
            </p>
          </section>
        )}
        <p className={workspace.help}>
          Plot geometry comes from your supplied drawing. The project placement editor supports an
          approximate visual draft; independent site coordinates can improve verification later.
          Satellite imagery is a visual background.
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
