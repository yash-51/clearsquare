import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';
import type { CameraOptions, MapEventType } from 'maplibre-gl';
import { isMobilePortrait } from '../viewport';

const openingZoomOffset = 0.55;
const maximumTileWait = 2300;
const previewHold = 180;
const titleHold = 1050;
const travelTime = 1450;

export function openingZoomFor(arrivalZoom: number, minimumZoom: number, mobile: boolean) {
  if (mobile) {
    const rasterZoomFloor = Math.min(arrivalZoom, Math.round(arrivalZoom) - 0.49);
    return Math.max(minimumZoom, arrivalZoom - 0.64, rasterZoomFloor);
  }
  // MapLibre rounds raster zoom for the satellite source's power-of-two tiles.
  // Keep the opening camera within the same raster level as the landing camera.
  const rasterZoomFloor = Math.round(arrivalZoom) - 0.48;
  return Math.max(
    minimumZoom,
    Math.min(arrivalZoom - 0.25, Math.max(arrivalZoom - openingZoomOffset, rasterZoomFloor)),
  );
}

export function useMapIntro(
  mapRef: RefObject<MapRef | null>,
  enabled: boolean,
  getArrival: () => CameraOptions | undefined,
  waitForSatellite = true,
) {
  const started = useRef(false);
  const cancel = useRef<(() => void) | null>(null);
  const [stage, setStage] = useState<'preview' | 'title' | 'flight' | null>(null);
  const arrivalCamera = useEffectEvent(getArrival);

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!enabled || !map || started.current) return;
    const arrival = arrivalCamera();
    if (!arrival || arrival.zoom === undefined) return;
    const { clientWidth, clientHeight } = map.getContainer();
    const mobile = isMobilePortrait(clientWidth, clientHeight);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (mobile) {
        started.current = true;
        map.jumpTo(arrival);
      }
      return;
    }
    const openingZoom = openingZoomFor(arrival.zoom, map.getMinZoom(), mobile);
    const arrivalPitch = arrival.pitch ?? 0;
    // Keep a visible camera move even when the landing zoom is near a raster level boundary.
    const openingPitch = mobile ? Math.max(0, arrivalPitch - 10) : arrivalPitch;
    if (arrival.zoom - openingZoom < 0.1 && openingPitch === arrivalPitch) return;
    started.current = true;
    map.jumpTo({ ...arrival, zoom: openingZoom, pitch: openingPitch });
    setStage('preview');

    let title: number | undefined;
    let fly: number | undefined;
    let finish: number | undefined;
    const loadedTiles = new Set<string>();
    const previewTileCount = map.getContainer().clientWidth < 650 ? 12 : 20;
    const wait = waitForSatellite
      ? window.setTimeout(() => {
          if (loadedTiles.size || (map.getSource('satellite') && map.isSourceLoaded('satellite')))
            showPreview();
          else skip();
        }, maximumTileWait)
      : undefined;

    function onSourceData(event: MapEventType['sourcedata']) {
      if (event.sourceId !== 'satellite' || event.tile?.state !== 'loaded' || !event.coord) return;
      loadedTiles.add(event.coord.key);
      if (loadedTiles.size >= previewTileCount) showPreview();
    }

    function showPreview() {
      window.clearTimeout(wait);
      map?.off('idle', showPreview);
      map?.off('sourcedata', onSourceData);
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
      window.clearTimeout(wait);
      window.clearTimeout(title);
      window.clearTimeout(fly);
      window.clearTimeout(finish);
      map?.off('idle', showPreview);
      map?.off('sourcedata', onSourceData);
      map?.off('movestart', onMove);
      cancel.current = null;
      setStage(null);
    }

    function onMove(event: MapEventType['movestart']) {
      if (event.originalEvent) close();
    }

    const skip = () => {
      close();
      map.jumpTo(arrival);
    };

    cancel.current = skip;
    map.on('movestart', onMove);
    if (waitForSatellite) {
      map.on('sourcedata', onSourceData);
      map.on('idle', showPreview);
    } else showPreview();
    return close;
  }, [enabled, mapRef, waitForSatellite]);

  return { stage, skip: () => cancel.current?.() };
}
