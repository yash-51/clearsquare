'use client';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';
import { useSatellitePreview } from '@/features/maps/components/use-satellite-preview';
import { useSatelliteSource } from '@/features/maps/components/use-satellite-source';
import type { SatellitePreview } from '@/features/maps/preview-model';
import type { ViewerMapAccess } from '../map-access';
import ViewerMap, { type ViewerMapProps } from './viewer-map';
import styles from '../viewer.module.css';
import { MapPresentation, type MapMode, type PlotPaletteTrial } from './map-presentation';
import { MapRecoveryNotice } from './map-recovery-notice';
import { getSiteContext } from '../site-context';
import { sahyadriApproachRoadKey } from '../plan-artwork';
import { shivShrustiOuterRoad } from '../shivshrusti-approach';

export default function BuyerMap({
  mapAccess,
  paletteTrial,
  placementEdit,
  onPlacementPin,
  ...props
}: Omit<ViewerMapProps, 'placement' | 'landscaping' | 'satellite' | 'onImageryError' | 'mapRef'> & {
  mapAccess: ViewerMapAccess | null;
  paletteTrial?: PlotPaletteTrial;
}) {
  const [mode, setMode] = useState<MapMode>(mapAccess ? 'satellite' : 'layout');
  const [landscaping, setLandscaping] = useState(true);
  const [expiredPreview, setExpiredPreview] = useState<SatellitePreview>();
  const renewalAttempt = useRef<SatellitePreview>(undefined);
  const started = useRef(false);
  const { state, open, pending, markUnavailable } = useSatellitePreview(
    mapAccess?.budget ?? null,
    mapAccess?.publicId,
  );
  const preview = state.preview;
  const expired = Boolean(preview && preview === expiredPreview);
  const visible = mode === 'satellite';
  const source = useSatelliteSource(preview);
  const map = useRef<MapRef>(null);
  const [renderError, setRenderError] = useState(false);
  useEffect(() => setRenderError(false), [preview]);
  const style = useMemo(
    () => ({
      ...source.style,
      layers: source.style.layers.map((layer) =>
        layer.id === 'satellite'
          ? {
              ...layer,
              layout: {
                ...layer.layout,
                visibility: visible && !expired ? ('visible' as const) : ('none' as const),
              },
            }
          : layer,
      ),
    }),
    [source.style, visible, expired],
  );
  const openMap = () => {
    if (!mapAccess) return;
    if (preview && Date.now() >= preview.expiresAt) {
      renewalAttempt.current = preview;
      markUnavailable();
    }
    const form = new FormData();
    form.set('latitude', String(mapAccess.placement.latitude));
    form.set('longitude', String(mapAccess.placement.longitude));
    open(form);
  };
  const renewExpiredMap = useEffectEvent(openMap);
  useEffect(() => {
    if (started.current || !mapAccess) return;
    started.current = true;
    openMap();
  }, [mapAccess]);
  useEffect(() => {
    if (!preview) return;
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      if (!preview) return;
      clearTimeout(timer);
      const remaining = preview.expiresAt - Date.now();
      if (remaining > 0) {
        timer = setTimeout(check, remaining);
        return;
      }
      setExpiredPreview(preview);
      // Mobile browsers may suspend timers while the tab is in the background.
      // Try once per expired session, when the buyer can actually use the map.
      if (
        mode === 'satellite' &&
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        renewalAttempt.current !== preview
      ) {
        renewExpiredMap();
      }
    }
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('online', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('online', check);
    };
  }, [preview, mode]);
  useEffect(() => {
    if (!props.nearbySelection || !mapAccess) return;
    setMode('satellite');
    // A user selected a nearby view. Start at most one new session for that action.
    if (!preview && !pending) openMap();
  }, [props.nearbySelection]);
  useEffect(() => {
    if (onPlacementPin && mapAccess) setMode('satellite');
  }, [Boolean(onPlacementPin), Boolean(mapAccess)]);
  const frameBeforeImagery = Boolean(props.data.publication && (
    shivShrustiOuterRoad(props.data) ||
    props.data.features.some(({ key, kind }) => key === sahyadriApproachRoadKey && kind === 'road')
  ));
  return (
    <>
      <ViewerMap
        {...props}
        previewIntro={props.previewIntro && (!mapAccess || Boolean(preview && source.ready))}
        landscaping={landscaping}
        placementEdit={placementEdit}
        onPlacementPin={onPlacementPin}
        placement={
          frameBeforeImagery || preview || getSiteContext(props.data)
            ? (placementEdit?.transform ?? mapAccess?.placement)
            : undefined
        }
        mapRef={map}
        onImageryError={(tile) => {
          source.markTileFailed(tile);
          setRenderError(true);
        }}
        satellite={
          preview && source.ready
            ? { preview, style, copyright: source.copyright, visible, expired }
            : undefined
        }
      />
      {preview && visible && !expired && (source.issue || renderError) && (
        <MapRecoveryNotice
          issue={source.issue ?? { reason: 'unavailable' }}
          onRetry={() => {
            const current = map.current?.getMap();
            if (current) {
              setRenderError(false);
              source.retry(current);
            }
          }}
        />
      )}
      <MapPresentation
        paletteTrial={paletteTrial}
        mode={mode}
        satelliteAvailable={Boolean(mapAccess)}
        pending={pending}
        landscaping={landscaping}
        onExplore={props.onExplore}
        onMode={(next) => {
          setMode(next);
          props.onExplore?.();
          if (next === 'satellite' && (!preview || expired)) openMap();
        }}
        onLandscaping={() => setLandscaping(!landscaping)}
      />
      {mode === 'satellite' && (pending || state.status === 'error' || expired) && (
        <div className={styles.mapFeedback} role="status">
          <span>
            {pending
              ? expired
                ? 'Refreshing satellite imagery…'
                : 'Opening satellite imagery…'
              : state.status === 'error'
                ? state.message
                : 'Satellite imagery needs a refresh. You can still use the layout.'}
          </span>
          {!pending && <button onClick={openMap}>Retry map</button>}
        </div>
      )}
    </>
  );
}
