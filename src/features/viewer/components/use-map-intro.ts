import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';
import type { CameraOptions, MapEventType } from 'maplibre-gl';

const openingZoomOffset = 0.55;
const maximumTileWait = 2300;
const previewHold = 180;
const titleHold = 1050;
const travelTime = 1450;

export function openingZoomFor(arrivalZoom: number, minimumZoom: number, mobile: boolean) {
  const minimumVisibleZoom = mobile ? 0.14 : 0.25;
  // MapLibre rounds raster zoom for the satellite source's power-of-two tiles.
  // Keep the opening camera within the same raster level as the landing camera.
  const rasterZoomFloor = Math.round(arrivalZoom) - (mobile ? 0.35 : 0.48);
  return Math.max(
    minimumZoom,
    Math.min(
      arrivalZoom - minimumVisibleZoom,
      Math.max(arrivalZoom - openingZoomOffset, rasterZoomFloor),
    ),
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
    if (
      !enabled ||
      !map ||
      started.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const arrival = arrivalCamera();
    if (!arrival || arrival.zoom === undefined) return;
    const mobile = map.getContainer().clientWidth < 650;
    const openingZoom = openingZoomFor(arrival.zoom, map.getMinZoom(), mobile);
    if (arrival.zoom - openingZoom < 0.1) return;
    started.current = true;
    map.jumpTo({ ...arrival, zoom: openingZoom });
    setStage('preview');

    let title: number | undefined;
    let fly: number | undefined;
    let finish: number | undefined;
    const loadedTiles = new Set<string>();
    const previewTileCount = map.getContainer().clientWidth < 650 ? 12 : 20;
    const wait = waitForSatellite ? window.setTimeout(() => {
      if (loadedTiles.size || (map.getSource('satellite') && map.isSourceLoaded('satellite')))
        showPreview();
      else skip();
    }, maximumTileWait) : undefined;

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
