'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { Marker, type MapRef } from 'react-map-gl/maplibre';
import * as maplibre from 'maplibre-gl';
import { Box, LocateFixed, MapPin, Minus, Plus } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MIN_PREVIEW_ZOOM, type SatellitePreview } from '../preview-model';
import styles from '../satellite.module.css';
import { Move } from 'lucide-react';
import { SatelliteOverlay, type PlacementOverlay } from './satellite-overlay';
import { useSatelliteSource } from './use-satellite-source';
import { placeLayout } from '@/features/alignment/visual-model';

export default function SatelliteMap({
  preview,
  placement,
  focus,
  onUnavailable,
  onReopen,
  reopening = false,
  picking,
  onPick,
  onCancelPick,
  sitePoints = [],
}: {
  preview: SatellitePreview;
  placement?: PlacementOverlay;
  focus?: [number, number] | null;
  onUnavailable?: () => void;
  onReopen?: () => void;
  reopening?: boolean;
  picking?: string;
  onPick?: (longitude: number, latitude: number) => void;
  onCancelPick?: () => void;
  sitePoints?: { label: string; longitude: number; latitude: number }[];
}) {
  const map = useRef<MapRef>(null);
  const frame = useRef<HTMLElement>(null);
  const source = useSatelliteSource(preview);
  const centre = focus ?? preview.center;
  const layoutBounds = useMemo(() => {
    if (!placement) return undefined;
    const points = placeLayout(placement.layout, placement.transform).geometry.features.flatMap(
      (f) => f.geometry.coordinates[0],
    );
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as [
      number,
      number,
      number,
      number,
    ];
  }, [placement?.layout, placement?.transform]);
  const [problem, setProblem] = useState<'expired' | 'webgl' | null>(null);
  const [warning, setWarning] = useState('');
  const [pitched, setPitched] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(() => map.current?.resize());
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!picking) return;
    setPitched(false);
    map.current?.jumpTo({ pitch: 0, bearing: 0 });
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancelPick?.();
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [picking, onCancelPick]);
  useEffect(() => {
    if (problem) onUnavailable?.();
  }, [problem, onUnavailable]);
  const bounds = useMemo(
    () =>
      [
        [preview.bounds.west, preview.bounds.south],
        [preview.bounds.east, preview.bounds.north],
      ].flat() as [number, number, number, number],
    [preview],
  );
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(preference.matches);
    const expiry = setTimeout(
      () => setProblem('expired'),
      Math.max(0, preview.expiresAt - Date.now()),
    );
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2');
    if (!context) setProblem('webgl');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return () => clearTimeout(expiry);
  }, [preview]);
  useEffect(() => {
    // Search jumps directly to its destination; animating across kilometres would
    // fetch intermediate imagery that the buyer/operator did not ask to inspect.
    if (focus) map.current?.jumpTo({ center: focus });
  }, [focus]);
  const toggle = () => {
    const next = !pitched;
    setPitched(next);
    map.current?.easeTo({
      pitch: next ? 50 : 0,
      bearing: next ? -15 : 0,
      duration: reduced ? 0 : 400,
    });
  };
  return (
    <section ref={frame} className={styles.mapFrame} aria-label="Private Google satellite preview">
      {problem ? (
        <div className={styles.mapMessage} role="alert">
          <strong>
            {problem === 'expired' ? 'Viewing session ended' : 'Satellite view unavailable'}
          </strong>
          <p>
            {problem === 'expired'
              ? 'Reopen the satellite view to continue. Your layout adjustments are still here.'
              : 'Interactive satellite viewing requires WebGL. The standalone project plan remains available.'}
          </p>
          {problem === 'expired' && onReopen && (
            <button
              type="button"
              className={styles.reopenButton}
              disabled={reopening}
              onClick={onReopen}
            >
              {reopening ? 'Reopening satellite view…' : 'Reopen satellite view'}
            </button>
          )}
        </div>
      ) : !source.ready ? (
        <div className={styles.loading}>Preparing satellite map…</div>
      ) : (
        <Map
          ref={map}
          mapLib={maplibre}
          mapStyle={source.style}
          initialViewState={{
            longitude: centre[0],
            latitude: centre[1],
            zoom: Math.min(placement ? 17 : 18, preview.maxZoom),
            bounds: layoutBounds,
            fitBoundsOptions: {
              padding: { top: 70, right: 80, bottom: 70, left: 24 },
              maxZoom: preview.maxZoom,
            },
          }}
          minZoom={MIN_PREVIEW_ZOOM}
          maxZoom={preview.maxZoom}
          maxBounds={bounds}
          maxPitch={50}
          renderWorldCopies={false}
          attributionControl={false}
          dragRotate={false}
          touchPitch={false}
          refreshExpiredTiles={false}
          cursor={picking ? 'crosshair' : 'grab'}
          onClick={(event) => {
            if (picking) onPick?.(event.lngLat.lng, event.lngLat.lat);
          }}
          onError={(event) => {
            if (event.error?.name === 'AbortError') return;
            // A failed image must not destroy every successfully loaded tile or the plan.
            setWarning('Some imagery could not load. Select this location again to retry.');
            onUnavailable?.();
          }}
        >
          {placement && <SatelliteOverlay placement={placement} />}
          {sitePoints.map((p) => (
            <Marker
              key={p.label}
              longitude={p.longitude}
              latitude={p.latitude}
              style={{ pointerEvents: 'none' }}
            >
              <span className={styles.sitePoint} title={`Site match ${p.label}`}>
                {p.label}
              </span>
            </Marker>
          ))}
          {!placement && (
            <Marker longitude={centre[0]} latitude={centre[1]} anchor="bottom">
              <span
                className={styles.focusMarker}
                role="img"
                aria-label="Viewing location"
                title="Viewing location · project placement remains unverified"
              >
                <MapPin size={30} fill="#00b9d6" stroke="#072632" strokeWidth={1.5} />
              </span>
            </Marker>
          )}
        </Map>
      )}
      {!problem && (
        <nav className={styles.controls} aria-label="Satellite map controls">
          {placement && (
            <button
              type="button"
              disabled={!placement.editable}
              title="Move layout to the centre of the current map view"
              aria-label="Place layout at map centre"
              onClick={() => {
                const centre = map.current?.getCenter();
                if (centre) {
                  placement.onMoveStart();
                  placement.onMove(centre.lng, centre.lat);
                }
              }}
            >
              <Move size={20} />
              <span>Place</span>
            </button>
          )}
          <button
            type="button"
            aria-label={pitched ? 'Switch to overhead view' : 'Switch to tilted view'}
            aria-pressed={pitched}
            disabled={Boolean(picking)}
            onClick={toggle}
          >
            <Box size={20} />
            <span>{pitched ? '2D' : '3D'}</span>
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => map.current?.zoomIn({ duration: reduced ? 0 : 200 })}
          >
            <Plus size={20} />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => map.current?.zoomOut({ duration: reduced ? 0 : 200 })}
          >
            <Minus size={20} />
          </button>
          <button
            type="button"
            aria-label={placement ? 'Centre view on layout' : 'Reset view to preview location'}
            title={
              placement
                ? 'Return to the layout without moving it'
                : 'Reset view to the entered location (not your GPS position)'
            }
            className={styles.reset}
            onClick={() => {
              setPitched(false);
              if (layoutBounds)
                map.current?.fitBounds(layoutBounds, {
                  padding: { top: 70, right: 80, bottom: 70, left: 24 },
                  maxZoom: preview.maxZoom,
                  bearing: 0,
                  pitch: 0,
                  duration: 0,
                });
              else
                map.current?.jumpTo({
                  center: placement
                    ? [placement.transform.longitude, placement.transform.latitude]
                    : centre,
                  zoom: Math.min(placement ? 17 : 18, preview.maxZoom),
                  bearing: 0,
                  pitch: 0,
                });
            }}
          >
            <LocateFixed size={20} />
            <span>Reset</span>
          </button>
        </nav>
      )}
      <p className={styles.mapBadge}>
        {placement
          ? placement.locked
            ? 'Approximate placement · locked'
            : 'Approximate placement · editing'
          : 'Private location preview · layout not placed'}
      </p>
      {picking && !problem && (
        <div className={styles.pickPrompt} role="status">
          <span>Tap site corner {picking} on the map</span>
          <button type="button" onClick={onCancelPick}>
            Cancel
          </button>
        </div>
      )}
      {!problem && warning && (
        <p role="alert" className={styles.mapWarning}>
          {warning}
        </p>
      )}
      <footer className={styles.attribution}>
        {/* Google's official unmodified attribution artwork, on a solid background. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/attribution/google-maps-white.svg" alt="Google Maps" height={18} />
        <details>
          <summary>Data sources</summary>
          <p>{source.copyright}</p>
        </details>
      </footer>
    </section>
  );
}
