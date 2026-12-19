import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';
import type { CameraOptions, MapEventType } from 'maplibre-gl';
import { isMobilePortrait } from '../viewport';

const openingZoomOffset = 0.28;
const maximumTileWait = 750;
const introStartupBudget = 1500;
const fadeIntroStartupBudget = 3500;
const previewHold = 120;
const titleHold = 850;
const travelTime = 850;

export function openingZoomFor(arrivalZoom: number, minimumZoom: number, mobile: boolean) {
  // MapLibre's raster source rounds its zoom. The tile-size adjustment is a whole
  // level, so the half-step boundary is the same for 256 px and 512 px tiles.
  const tileLevelFloor = Math.min(arrivalZoom, Math.round(arrivalZoom) - 0.49);
  const offset = mobile ? 0.32 : openingZoomOffset;
  return Math.min(arrivalZoom, Math.max(minimumZoom, arrivalZoom - offset, tileLevelFloor));
}

export function useMapIntro(
  mapRef: RefObject<MapRef | null>,
  enabled: boolean,
  getArrival: () => CameraOptions | undefined,
  waitForSatellite = true,
  satelliteAlreadyReady = false,
) {
  const started = useRef(false);
  const openedAt = useRef<number | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const [stage, setStage] = useState<'preview' | 'title' | 'flight' | null>(null);
  const arrivalCamera = useEffectEvent(getArrival);

  useEffect(() => {
    openedAt.current ??= performance.now();
    const map = mapRef.current?.getMap();
    if (!enabled || !map || started.current) return;
    const target = arrivalCamera();
    if (!target || target.zoom === undefined) return;
    const arrival = { ...target, zoom: target.zoom };
    const { clientWidth, clientHeight } = map.getContainer();
    const mobile = isMobilePortrait(clientWidth, clientHeight);
    const startupBudget = satelliteAlreadyReady ? fadeIntroStartupBudget : introStartupBudget;
    const tileWait = Math.min(maximumTileWait, startupBudget - (performance.now() - openedAt.current));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || (waitForSatellite && tileWait <= 0)) {
      started.current = true;
      if (!satelliteAlreadyReady) map.jumpTo(arrival);
      return;
    }
    const openingZoom = openingZoomFor(arrival.zoom, map.getMinZoom(), mobile);
    const arrivalPitch = arrival.pitch ?? 0;
    // Keep a visible camera move even when the landing zoom is near a raster level boundary.
    const openingPitch = mobile ? Math.max(0, arrivalPitch - 6) : arrivalPitch;
    started.current = true;
    if (arrival.zoom - openingZoom < 0.1 && openingPitch === arrivalPitch) {
      map.jumpTo(arrival);
      return;
    }

    let title: number | undefined;
    let fly: number | undefined;
    let finish: number | undefined;
    let wait: number | undefined;
    let introCameraStarted = false;

    function stopWaiting() {
      window.clearTimeout(wait);
      map?.off('idle', onTilesIdle);
      map?.off('error', skip);
    }

    function onTilesIdle() {
      // Idle is driven by the opening camera's visible tiles. A few completed
      // tile requests alone are not enough to start the intro.
      if (map?.getSource('satellite') && map.isSourceLoaded('satellite') && map.areTilesLoaded()) {
        showPreview();
      }
    }

    function showPreview() {
      stopWaiting();
      introCameraStarted = true;
      setStage('preview');
      map?.jumpTo({ ...arrival, zoom: openingZoom, pitch: openingPitch });
      title = window.setTimeout(() => {
        setStage('title');
        fly = window.setTimeout(() => {
          setStage('flight');
          map?.easeTo({ ...arrival, duration: travelTime });
          finish = window.setTimeout(close, travelTime);
        }, titleHold);
      }, previewHold);
    }

    function close() {
      stopWaiting();
      window.clearTimeout(title);
      window.clearTimeout(fly);
      window.clearTimeout(finish);
      map?.off('movestart', onMove);
      cancel.current = null;
      setStage(null);
    }

    function onMove(event: MapEventType['movestart']) {
      if (event.originalEvent) close();
    }

    function skip() {
      close();
      if (introCameraStarted) map?.jumpTo(arrival);
    }

    cancel.current = skip;
    map.on('movestart', onMove);
    if (waitForSatellite && !satelliteAlreadyReady) {
      map.on('idle', onTilesIdle);
      map.on('error', skip);
      wait = window.setTimeout(skip, tileWait);
      // Leave the buyer at the landing view during loading. A slow session
      // never moves backwards for a fly-in that will be skipped.
      map.jumpTo(arrival);
      map.triggerRepaint();
    } else {
      showPreview();
    }
    return close;
  }, [enabled, mapRef, waitForSatellite, satelliteAlreadyReady]);

  return { stage, skip: () => cancel.current?.() };
}
