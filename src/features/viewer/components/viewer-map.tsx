'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import Map, { Layer, Marker, Popup, Source, type MapRef } from 'react-map-gl/maplibre';
import * as maplibre from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import { Bookmark, Move } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ViewerData } from '../model';
import { createPlanScene } from '../scene';
import { drawingPreview, layoutRoadLabels, layoutRoadMarkings } from '../layout-linework';
import { sahyadriApproachRoadKey, createRoadsideArtwork, roadsideTreeMarkers } from '../plan-artwork';
import { sahyadriRoadLabel, sahyadriRoadSign } from '../sahyadri-approach';
import siteContextStyles from '../site-context.module.css';
import styles from '../viewer.module.css';
import chrome from '../viewer-chrome.module.css';
import { withSatelliteFocus } from '../satellite-focus';
import { openingSatelliteTiles } from '../opening-satellite-tiles';
import { planPalette as palette, type PlotStatusColors } from '../palette';
import { PlanArtworkLayer } from './plan-artwork-layer';
import { shreeGaneshRoadLabelDirections } from '../shree-ganesh-artwork';
import { AmenityAssetsLayer } from './amenity-assets-layer';
import { SitePresentationLayer } from './site-presentation-layer';
import { SiteContextLayer } from './site-context-layer';
import { PhaseTwoAdjustment } from './phase-two-adjustment';
import type { usePhaseTwoAdjustment } from './use-phase-two-adjustment';
import adjustmentStyles from '../phase-two-adjustment.module.css';
import { getSiteContext, siteContextBounds } from '../site-context';
import { PlanFallback } from './plan-fallback';
import { MapCompass } from './map-compass';
import { MapCameraControls } from './map-camera-controls';
import { NearbyMapMarkers, NearbyMapBar } from './nearby-map';
import { mappedNearbyPlaces, nearbyBounds, type NearbySelection } from '../nearby';
import cardStyles from '../plot-card.module.css';
import { fitMobileIntro, isMobilePortrait, nearbyPadding, plotSummaryPan, viewerPadding } from '../viewport';
import type { PlacementTransform } from '@/features/alignment/visual-model';
import type { SatellitePreview } from '@/features/maps/preview-model';
import type { SatelliteTile } from '@/features/maps/tile-transport';
import { isAllowedTile, MIN_PREVIEW_ZOOM } from '@/features/maps/preview-model';
import type { Point } from '@/lib/geometry';
import { placedAssetArtwork } from '../placed-asset-artwork';
import { grassArtwork, landscapingLabel } from '../grass-artwork';
import { GrassSurface } from './grass-surface';
import artworkStyles from '../plan-artwork.module.css';
import { PlacedAssetsLayer } from './placed-assets-layer';
import { shivShrustiEntranceGate, shivShrustiEntranceView, shivShrustiPlotArea } from '../shivshrusti-approach';
import { useMapIntro } from './use-map-intro';
import introStyles from './map-intro.module.css';
import type { LayoutDecoration } from '../layout-decoration';
import studioStyles from './buyer-layout-studio.module.css';

maplibre.setWorkerUrl(
  new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString(),
);
const plotPopupOffset = 18;
const overhead = { pitch: 0, bearing: 0 };
const crystalCityPerspective = { pitch: 38, bearing: 46 };
const standardPerspective = { pitch: 52, bearing: -20 };
const mapStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': palette.background } },
  ],
};
export type ViewerMapProps = {
  data: ViewerData;
  previewIntro?: boolean;
  adminMap?: boolean;
  decoration?: LayoutDecoration;
  onPlacementPin?: (point: Point) => void;
  assetSelection?: {
    items: { id: string; point: Point; label: string; marker: string; tree?: boolean; draggable?: boolean }[];
    selectedId: string;
    selectedTreeIds?: string[];
    trees?: boolean;
    onRoadLabelSelect?: (id: string) => void;
    highlights?: Point[];
    onSelect: (id: string) => void;
    onMove?: (id: string, point: Point) => void;
    onMoveEnd?: (id: string, point: Point) => void;
    drawing?: {
      points: Point[];
      outline?: Point[];
      trees?: Point[];
      onPoint: (point: Point) => void;
      onMovePoint?: (index: number, point: Point) => void;
      handles?: string[];
    };
  };
  placementEdit?: {
    transform: PlacementTransform;
    opacity?: number;
    showNaturalImagery?: boolean;
    onMove?: (transform: PlacementTransform) => void;
  };
  phaseTwoAdjustment: ReturnType<typeof usePhaseTwoAdjustment>;
  bottomInset: number;
  showStatus?: boolean;
  statusColors: PlotStatusColors;
  selectedCard?: ReactNode;
  selected: string | null;
  saved: string[];
  matches: string[] | null;
  onSelect: (id: string) => void;
  onAmenities?: () => void;
  onExplore?: () => void;
  nearbySelection?: NearbySelection | null;
  onNearbySelect?: (id: string | null) => void;
  onNearbyClose?: () => void;
  placement?: PlacementTransform;
  landscaping?: boolean;
  mapRef?: RefObject<MapRef | null>;
  onImageryError?: (tile: SatelliteTile) => void;
  satellite?: {
    preview: SatellitePreview;
    style: StyleSpecification;
    copyright: string;
    visible: boolean;
    expired: boolean;
  };
};
export default function ViewerMap({
  data,
  previewIntro = false,
  adminMap = false,
  decoration = data.layoutDecoration,
  assetSelection,
  onPlacementPin,
  placementEdit,
  phaseTwoAdjustment: adjustment,
  bottomInset,
  showStatus = false,
  statusColors,
  selectedCard,
  selected,
  saved,
  matches,
  onSelect,
  onAmenities,
  onExplore,
  nearbySelection,
  onNearbySelect,
  onNearbyClose,
  placement,
  landscaping = true,
  satellite,
  mapRef,
  onImageryError,
}: ViewerMapProps) {
  // Geometry stays fixed across inventory refreshes, preserving camera and map session.
  const geometry = useRef(data).current;
  const scene = useMemo(() => createPlanScene(geometry, placement), [geometry, placement]);
  const drawing = assetSelection?.drawing;
  const treeEdits = decoration?.roadsideTreeEdits;
  const vergePlanting = useMemo(() => treeEdits
    ? createRoadsideArtwork(scene.artwork.roadside, scene.toDisplay, scene.metresPerUnit, treeEdits)
    : scene.artwork.vergePlanting, [scene, treeEdits]);
  const editorItems = assetSelection?.trees && landscaping
    ? [...assetSelection.items, ...roadsideTreeMarkers(scene.artwork.roadside, decoration)]
    : assetSelection?.items;
  const drawingData = useMemo(
    () => drawing?.points.length || assetSelection?.highlights?.length
      ? drawingPreview(drawing?.outline ?? drawing?.points ?? [], scene.toDisplay,
        drawing ? drawing.trees : assetSelection?.highlights)
      : undefined,
    [drawing?.points, drawing?.outline, drawing?.trees, assetSelection?.highlights, scene.toDisplay],
  );
  const artwork = useMemo(() => ({
    ...scene.artwork,
    vergePlanting,
    lanes: layoutRoadMarkings(scene.artwork.lanes, decoration, scene.toDisplay),
    labels: layoutRoadLabels(scene.artwork.labels, decoration, scene.toDisplay),
  }), [scene, decoration, vergePlanting]);
  const editingPlacement = Boolean(placementEdit?.onMove);
  const placementOpacity = placementEdit?.opacity ?? 1;
  const fittedEditorSite = useRef(false);
  const grass = useMemo(
    () => decoration?.grassAreas?.length ? grassArtwork(decoration.grassAreas, scene.toDisplay) : null,
    [decoration, scene],
  );
  const placedArtwork = useMemo(() => {
    const savedAssets = decoration?.placed ?? [];
    const defaultGate = savedAssets.some(({ kind }) => kind === 'gate')
      ? undefined
      : shivShrustiEntranceGate(geometry);
    const assets = defaultGate ? [...savedAssets, defaultGate] : savedAssets;
    return assets.length
      ? placedAssetArtwork(assets, scene.toDisplay, scene.metresPerUnit, geometry.coordinates.yAxis)
      : null;
  }, [decoration, scene, geometry]);
  const baseContext = placement ? getSiteContext(geometry) : null;
  const savedContext = useMemo(
    () =>
      baseContext && adjustment.saved ? getSiteContext(geometry, adjustment.saved) : baseContext,
    [baseContext, geometry, adjustment.saved],
  );
  const draft = adjustment.draft;
  const adjustingPhaseTwo = Boolean(draft);
  const context = useMemo(
    () => (savedContext && draft ? getSiteContext(geometry, draft, false) : savedContext),
    [draft, geometry, savedContext],
  );
  const phaseThreeMouth = useMemo((): [Point, Point] | undefined => {
    if (!baseContext) return;
    const access = geometry.features.find(
      ({ kind, label }) => kind === 'road' && /access road/i.test(label),
    );
    if (!access) return;
    const ends = access.ring
      .slice(0, -1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2);
    if (ends.length !== 2) return;
    const [west, east] = ends.sort((a, b) => a[0] - b[0]);
    return [scene.toDisplay(west), scene.toDisplay(east)];
  }, [baseContext, geometry, scene]);
  const phaseThreeLabel = useMemo(() => {
    if (!baseContext) return;
    const points = geometry.plots.flatMap(({ ring }) => ring);
    const xs = points.map(([x]) => x);
    const top = Math.min(...points.map(([, y]) => y));
    return scene.toDisplay([(Math.min(...xs) + Math.max(...xs)) / 2, top]);
  }, [baseContext, geometry.plots, scene]);
  const siteBounds = useMemo(
    () => (savedContext ? siteContextBounds(scene.bounds, savedContext) : scene.bounds),
    [scene.bounds, savedContext],
  );
  const parcels = useMemo(() => {
    const colors = new globalThis.Map(data.plots.map((p) => [p.id, statusColors[p.status]]));
    return {
      ...scene.plots,
      features: scene.plots.features.map((f) => ({
        ...f,
        properties: { ...f.properties, inventoryColor: colors.get(String(f.properties?.id)) },
      })),
    };
  }, [scene, data.plots, statusColors]);
  const { west, east, north, south } = satellite?.preview.bounds ?? {};
  const nearbyPlaces = useMemo(
    () =>
      placement &&
      west !== undefined &&
      east !== undefined &&
      north !== undefined &&
      south !== undefined
        ? mappedNearbyPlaces(data.nearby, { west, east, north, south })
        : [],
    [data.nearby, west, east, north, south, placement],
  );
  const showingNearby = Boolean(
    nearbySelection && placement && satellite?.visible && nearbyPlaces.length,
  );
  const viewBounds = useMemo(
    () =>
      showingNearby
        ? nearbyBounds(siteBounds, nearbyPlaces, nearbySelection?.id ?? null)
        : siteBounds,
    [showingNearby, nearbySelection, nearbyPlaces, siteBounds],
  );
  const internalMap = useRef<MapRef>(null);
  const map = mapRef ?? internalMap;
  const plotPopup = useRef<maplibre.Popup>(null);
  const compassNeedle = useRef<SVGSVGElement>(null);
  const selectedLabel = scene.labels.find((label) => label.id === selected);
  const showingCard = Boolean(selectedCard);
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const [compact, setCompact] = useState(false);
  const [short, setShort] = useState(false);
  const [reduced, setReduced] = useState(false);
  const hasSahyadriApproach = geometry.features.some(
    ({ kind, key }) => kind === 'road' && key === sahyadriApproachRoadKey,
  );
  const approachSign = hasSahyadriApproach ? scene.toDisplay(sahyadriRoadSign) : null;
  const shivShrustiView = shivShrustiEntranceView(geometry, scene.toDisplay);
  const initialOrientation = !adjustment.enabled && geometry.project.perspective_enabled
    ? baseContext ? crystalCityPerspective : shivShrustiView ?? (hasSahyadriApproach ? standardPerspective : overhead)
    : overhead;
  const projectOrientation = useRef(initialOrientation);
  const [camera, setCamera] = useState({ ...initialOrientation, zoom: null as number | null });
  const perspective = camera.pitch >= 5;
  const shivShrustiWidthLabel = (label: { kind: string; text: string }) =>
    shivShrustiView && label.kind === 'road' && /^(18|30)\s*(?:FT\b|FEET\b|['′])/i.test(label.text.trim());
  const shivShrustiRoadLabelAngle = (label: (typeof artwork.labels)[number]) => {
    const current = map.current;
    if (!current || !perspective || !shivShrustiWidthLabel(label)) return;
    const [start, end] = label.ends.map((point) => current.project(point));
    const angle = Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI;
    return angle > 90 ? angle - 180 : angle < -90 ? angle + 180 : angle;
  };
  const [labels, setLabels] = useState<string[]>([]);
  const [areaLabels, setAreaLabels] = useState<string[]>([]);
  const plotAreas = useMemo(() => {
    const areas = new globalThis.Map<string, string>();
    if (!shivShrustiView) return areas;
    for (const plot of geometry.plots) {
      const area = shivShrustiPlotArea(plot);
      if (area) areas.set(plot.id, area);
    }
    return areas;
  }, [geometry, Boolean(shivShrustiView)]);
  const [referenceLabels, setReferenceLabels] = useState<string[]>([]);
  const [featureLabels, setFeatureLabels] = useState<string[]>([]);
  const [amenityVisibility, setAmenityVisibility] = useState({
    assets: [] as string[],
    labels: [] as string[],
  });
  const [projectZoom, setProjectZoom] = useState<number | null>(null);
  const nearbyVisible =
    showingNearby ||
    Boolean(
      placement &&
      satellite?.visible &&
      projectZoom !== null &&
      camera.zoom !== null &&
      camera.zoom < projectZoom - 2,
    );
  const fadeOpeningSatellite = Boolean(data.publication && (hasSahyadriApproach || shivShrustiView));
  const [openingImageryVisible, setOpeningImageryVisible] = useState(false);
  const [framedSatellite, setFramedSatellite] = useState<SatellitePreview>();
  const openingTiles = useRef<{ preview: SatellitePreview; loaded: Set<string>; failed: boolean }>(null);
  const exploredBeforeIntro = useRef(false);
  const checkOpeningTiles = (current: maplibre.Map, idle = false) => {
    if (!fadeOpeningSatellite || openingImageryVisible || !satellite?.visible || satellite.expired) return;
    const tiles = openingTiles.current;
    if (tiles?.preview !== satellite.preview || !tiles.loaded.size) return;
    const required = openingSatelliteTiles(current, siteBounds, satellite.preview);
    const focusReady = required.length > 0 && required.every((tile) => tiles.loaded.has(tile));
    // A buyer who pans away can reveal the new viewport when its tiles finish.
    if (focusReady || (idle && !tiles.failed && current.areTilesLoaded())) setOpeningImageryVisible(true);
  };
  const satelliteStyle = !fadeOpeningSatellite || framedSatellite === satellite?.preview
    ? satellite?.style
    : undefined;
  const showNaturalImagery = placementEdit?.showNaturalImagery;
  const focusedStyle = useMemo(() => {
    if (!satelliteStyle) return mapStyle;
    const style = showNaturalImagery ? satelliteStyle : withSatelliteFocus(satelliteStyle, projectZoom);
    if (!fadeOpeningSatellite) return style;
    return {
      ...style,
      layers: style.layers.map((layer) =>
        layer.id === 'satellite' && layer.type === 'raster'
          ? { ...layer, paint: {
              ...layer.paint,
              'raster-opacity': openingImageryVisible ? 1 : 0,
              'raster-opacity-transition': { duration: reduced ? 0 : 250 },
            } }
          : layer,
      ),
    } satisfies StyleSpecification;
  }, [satelliteStyle, projectZoom, showNaturalImagery, fadeOpeningSatellite, openingImageryVisible, reduced]);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 760px)'),
      motion = window.matchMedia('(prefers-reduced-motion: reduce)'),
      shortViewport = window.matchMedia('(max-height: 600px)');
    const update = () => {
      setCompact(mobile.matches);
      setShort(shortViewport.matches);
      setReduced(motion.matches);
    };
    update();
    mobile.addEventListener('change', update);
    shortViewport.addEventListener('change', update);
    motion.addEventListener('change', update);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2');
    if (!context) setFallback(true);
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return () => {
      mobile.removeEventListener('change', update);
      shortViewport.removeEventListener('change', update);
      motion.removeEventListener('change', update);
    };
  }, []);
  const padding = (pitched = false) => {
    const container = map.current?.getContainer();
    const width = container?.clientWidth ?? 440;
    const height = container?.clientHeight ?? 844;
    // Keep Crystal City's west entrance clear of the desktop availability legend.
    const inset = savedContext && !showingNearby && width > 760 ? 285 : bottomInset;
    const frame = (showingNearby ? nearbyPadding : viewerPadding)(width, height, inset);
    if (pitched && savedContext && !showingNearby) {
      // Bring the Phase 3 plots toward the middle and leave the foreground in frame.
      if (width > 760) {
        frame.top *= 0.62;
        frame.bottom *= 0.5;
        frame.right = Math.min(width * 0.17, 225);
      } else if (height > width) {
        frame.top = Math.min(frame.top, Math.max(110, height * 0.17));
        frame.bottom = Math.min(frame.bottom, Math.max(155, height * 0.235));
        frame.left = 12;
        frame.right = 58;
      }
    }
    return frame;
  };
  const fittedView = (orientation: typeof overhead, introduction = false) => {
    const current = map.current;
    if (!current) return;
    const { clientWidth, clientHeight } = current.getContainer();
    const maxZoom = satellite?.preview.maxZoom ?? 22;
    const closeSahyadriView = hasSahyadriApproach && !showingNearby && orientation.pitch >= 5;
    const closeShivShrustiView = shivShrustiView && !showingNearby && orientation.pitch >= 5;
    const shivShrustiZoom = closeShivShrustiView
      ? isMobilePortrait(clientWidth, clientHeight) ? 0.22 : 0.32
      : 0;
    if ((introduction || closeSahyadriView) && isMobilePortrait(clientWidth, clientHeight)) {
      const vertices = scene.plots.features.flatMap(({ geometry }) =>
        geometry.coordinates[0].map(([longitude, latitude]): Point => {
          const point = maplibre.MercatorCoordinate.fromLngLat([longitude, latitude]);
          return [point.x, point.y];
        }),
      );
      const close = fitMobileIntro(
        vertices, clientWidth, clientHeight, bottomInset, orientation, maxZoom, !closeSahyadriView && !closeShivShrustiView,
      );
      if (close) return {
        ...orientation,
        bearing: close.bearing,
        zoom: Math.min(maxZoom, close.zoom + (closeSahyadriView ? 0.08 : shivShrustiZoom)),
        center: new maplibre.MercatorCoordinate(...close.center, 0).toLngLat(),
      };
    }
    const options = {
      absolutePadding: true,
      padding: padding(orientation.pitch >= 5),
      maxZoom,
      ...orientation,
    };
    const fitted = current.cameraForBounds(viewBounds, options);
    if (!fitted || fitted.zoom === undefined) return;
    const entranceFraming =
      savedContext &&
      !showingNearby &&
      orientation.pitch === crystalCityPerspective.pitch &&
      orientation.bearing === crystalCityPerspective.bearing;
    // The geographic bounding box includes empty corners beside the diagonal plan.
    const zoom = Math.min(maxZoom, fitted.zoom + (entranceFraming ? 0.36 : closeSahyadriView ? 0.12 : shivShrustiZoom));
    return { ...fitted, ...orientation, zoom };
  };
  const fitView = (orientation: typeof overhead, duration: number) => {
    const target = fittedView(orientation);
    if (target) map.current?.easeTo({ ...target, duration });
  };
  const fit = () => {
    const current = map.current;
    if (!current) return;
    // Calibrate to the whole project's unselected viewport, never the current zoom.
    const container = current.getContainer();
    if (container.clientWidth < 100 || container.clientHeight < 120) return;
    const camera = current.cameraForBounds(siteBounds, {
      absolutePadding: true,
      padding: viewerPadding(container.clientWidth, container.clientHeight, 120),
      maxZoom: satellite?.preview.maxZoom ?? 22,
      bearing: 0,
    });
    if (camera?.zoom !== undefined) setProjectZoom(camera.zoom);
    fitView(showingNearby ? overhead : projectOrientation.current, 0);
  };
  const syncCamera = () => {
    const current = map.current;
    if (!current) return;
    const orientation = { pitch: current.getPitch(), bearing: current.getBearing() };
    if (!showingNearby && !adjustingPhaseTwo) projectOrientation.current = orientation;
    if (compassNeedle.current)
      compassNeedle.current.style.transform = `rotate(${-orientation.bearing}deg)`;
    setCamera({ ...orientation, zoom: current.getZoom() });
  };
  const updateLabels = () => {
    const current = map.current;
    if (!current) return;
    // Bounded DOM labels, recomputed after gestures rather than on every camera frame.
    const nextLabels = scene.labels
      .filter((p) => {
        const center = current.project(p.position);
        const nearby = current.project(p.widthPoint);
        return (
          Math.hypot(nearby.x - center.x, nearby.y - center.y) * 2 >
          Math.max(28, p.label.length * 7 + 10)
        );
      })
      .slice(0, 100)
      .map((p) => p.id);
    setLabels((previous) => (previous.join() === nextLabels.join() ? previous : nextLabels));
    if (plotAreas.size) {
      const next = scene.plots.features.filter(({ geometry, properties }) => {
        const id = String(properties?.id);
        if (!plotAreas.has(id)) return false;
        const points = geometry.coordinates[0].map(([lng, lat]) => current.project([lng, lat]));
        const xs = points.map(({ x }) => x);
        const ys = points.map(({ y }) => y);
        return Math.max(...xs) - Math.min(...xs) >= 38 && Math.max(...ys) - Math.min(...ys) >= 23;
      }).map(({ properties }) => String(properties?.id));
      setAreaLabels((previous) => previous.join() === next.join() ? previous : next);
    }
    const nextReferenceLabels =
      context?.phaseTwo.labels
        .filter((plot) => {
          const center = current.project(plot.position);
          const width = current.project(plot.widthPoint);
          const height = current.project(plot.heightPoint);
          return (
            Math.hypot(width.x - center.x, width.y - center.y) * 2 >= 18 &&
            Math.hypot(height.x - center.x, height.y - center.y) * 2 >= 15
          );
        })
        .map((plot) => plot.label) ?? [];
    setReferenceLabels((previous) =>
      previous.join() === nextReferenceLabels.join() ? previous : nextReferenceLabels,
    );
    const pitchedRoadLabels = current.getPitch() >= 5;
    const nextFeatures = [...artwork.labels, ...(context?.phaseTwo.artwork.labels ?? [])]
      .filter((label) => {
        const a = current.project(label.ends[0]),
          b = current.project(label.ends[1]);
        return (
          Math.hypot(a.x - b.x, a.y - b.y) >
          (label.kind === 'amenity' ? 32 : shivShrustiWidthLabel(label) && pitchedRoadLabels ? Math.max(60, label.text.length * 4 + 12) : label.manual ? label.text.length * (label.approachWidth ? 9 : 7) + 12 : Math.max(90, label.text.length * 7 + 20))
        );
      })
      .map((label) => label.id);
    setFeatureLabels((previous) =>
      previous.join() === nextFeatures.join() ? previous : nextFeatures,
    );
    const nextAmenities = { assets: [] as string[], labels: [] as string[] };
    const pitched = current.getPitch() >= 5;
    for (const asset of scene.amenityAssets.assets) {
      const a = current.project(asset.extent[0]),
        b = current.project(asset.extent[1]),
        c = current.project(asset.extent[2]);
      const width = Math.hypot(a.x - b.x, a.y - b.y),
        height = Math.hypot(c.x - (a.x + b.x) / 2, c.y - (a.y + b.y) / 2) * 2;
      if (pitched ? Math.max(width, height) > 8 : Math.min(width, height) > 22)
        nextAmenities.assets.push(asset.id);
      if (width > 125 && height > 135) nextAmenities.labels.push(asset.id);
    }
    setAmenityVisibility((previous) =>
      previous.assets.join() === nextAmenities.assets.join() &&
      previous.labels.join() === nextAmenities.labels.join()
        ? previous
        : nextAmenities,
    );
  };
  useEffect(() => {
    if (!ready || fallback || adjustingPhaseTwo || editingPlacement) return;
    if (fadeOpeningSatellite && satellite?.preview && framedSatellite !== satellite.preview) {
      // Fit while the style still has no raster source. Attaching it first can
      // request tiles near the allowance boundary using the previous camera.
      if (!framedSatellite && !exploredBeforeIntro.current) fit();
      setFramedSatellite(satellite.preview);
      return;
    }
    fit();
  }, [ready, fallback, compact, short, reduced, scene, bottomInset, viewBounds, adjustingPhaseTwo, editingPlacement, fadeOpeningSatellite, satellite?.preview]);
  useEffect(() => {
    if (!ready || fallback || !placement || !editingPlacement || fittedEditorSite.current) return;
    fittedEditorSite.current = true;
    fit();
  }, [ready, fallback, Boolean(placement), editingPlacement]);
  useEffect(() => {
    if (!ready || fallback || !selected || !showingCard) return;
    const label = scene.labels.find((p) => p.id === selected);
    const current = map.current;
    if (!label || !current) return;
    const container = current.getContainer();
    const offset = plotSummaryPan(
      current.project(label.position),
      container.clientWidth,
      container.clientHeight,
      (plotPopup.current?.getElement()?.offsetHeight ?? 0) + plotPopupOffset,
    );
    if (Math.hypot(...offset) > 1) current.panBy(offset, { duration: reduced ? 0 : 250 });
  }, [selected, showingCard, ready, fallback, compact, short, reduced, scene]);
  const intro = useMapIntro(
    map,
    Boolean(
      ready && !fallback &&
        (!data.publication || adminMap || data.buyerVisibility?.introAnimation !== false) &&
      ((data.publication && placement && satellite?.visible && !satellite.expired) ||
        (previewIntro && (!satellite || (satellite.visible && !satellite.expired)))) &&
      (!fadeOpeningSatellite || (openingImageryVisible && !exploredBeforeIntro.current)) &&
      !selected && !showingNearby && !editingPlacement && !adjustment.enabled,
    ),
    () => fittedView(
      !data.project.perspective_enabled
        ? overhead
        : savedContext ? crystalCityPerspective : shivShrustiView ?? standardPerspective,
      !shivShrustiView && !hasSahyadriApproach,
    ),
    Boolean(satellite?.visible),
    fadeOpeningSatellite && openingImageryVisible,
  );
  const togglePerspective = () => {
    onExplore?.();
    const next = (map.current?.getPitch() ?? 0) < 5;
    const angled = savedContext ? crystalCityPerspective : shivShrustiView ?? standardPerspective;
    fitView(next ? angled : overhead, reduced ? 0 : 450);
  };
  const initialFit = {
    ...projectOrientation.current,
    padding: { top: 100, bottom: 120, left: 25, right: 45 },
    linear: true,
  } satisfies maplibre.FitBoundsOptions;
  return (
    <>
      <div className={styles.map} aria-label="Interactive project layout">
        {fallback ? (
          <PlanFallback
            data={data}
            decoration={decoration}
            assetSelection={assetSelection}
            scene={scene}
            selected={selected}
            saved={saved}
            matches={matches}
            landscaping={landscaping}
            showStatus={showStatus}
            statusColors={statusColors}
            onSelect={onSelect}
            onAmenities={onAmenities}
          />
        ) : (
          <Map
            ref={map}
            mapLib={maplibre}
            initialViewState={{
              bounds: siteBounds,
              ...projectOrientation.current,
              fitBoundsOptions: initialFit,
            }}
            mapStyle={focusedStyle}
            attributionControl={false}
            minZoom={satellite ? MIN_PREVIEW_ZOOM : 10}
            // Magnify vector facility details while the raster source remains capped
            // at the approved imagery zoom; this does not request higher-zoom tiles.
            maxZoom={satellite ? Math.min(24, satellite.preview.maxZoom + 2) : 24}
            maxBounds={
              satellite
                ? [
                    satellite.preview.bounds.west,
                    satellite.preview.bounds.south,
                    satellite.preview.bounds.east,
                    satellite.preview.bounds.north,
                  ]
                : undefined
            }
            renderWorldCopies={false}
            refreshExpiredTiles={false}
            maxPitch={60}
            onLoad={() => {
              setReady(true);
              syncCamera();
              updateLabels();
            }}
            onSourceData={(event) => {
              if (!fadeOpeningSatellite || openingImageryVisible || !satellite?.visible ||
                  event.sourceId !== 'satellite' || event.tile?.state !== 'loaded' || !event.coord) return;
              if (openingTiles.current?.preview !== satellite.preview)
                openingTiles.current = { preview: satellite.preview, loaded: new Set(), failed: false };
              const { z, x, y } = event.coord.canonical;
              openingTiles.current.loaded.add(`${z}/${x}/${y}`);
              checkOpeningTiles(event.target);
            }}
            onIdle={(event) => {
              updateLabels();
              checkOpeningTiles(event.target, true);
            }}
            onMoveStart={(event) => {
              if (event.originalEvent) exploredBeforeIntro.current = true;
            }}
            onResize={() => {
              if (ready && !adjustingPhaseTwo && !intro.stage) fit();
            }}
            onRotate={(event) => {
              if (compassNeedle.current)
                compassNeedle.current.style.transform = `rotate(${-event.viewState.bearing}deg)`;
            }}
            onMoveEnd={() => {
              updateLabels();
              syncCamera();
            }}
            onDragStart={() => onExplore?.()}
            onZoomStart={(event) => {
              if (event.originalEvent) onExplore?.();
            }}
            onClick={(event) => {
              exploredBeforeIntro.current = true;
              if (onPlacementPin) {
                if (placement && satellite?.visible && !satellite.expired)
                  onPlacementPin([event.lngLat.lng, event.lngLat.lat]);
                return;
              }
              if (drawing) {
                drawing.onPoint(scene.fromDisplay([event.lngLat.lng, event.lngLat.lat]));
                return;
              }
              if (assetSelection?.trees) {
                const layers = [
                  'placed-asset-trees-solid-volumes', 'buyer-art-roadside-trees-solid-volumes',
                  'placed-asset-trees-crowns', 'buyer-art-roadside-trees-crowns',
                ].filter((id) => event.target.getLayer(id));
                const tree = layers.length && event.target.queryRenderedFeatures(event.point, { layers })
                  .find(({ properties }) => properties.editorId && !properties.shadow);
                if (tree) assetSelection.onSelect(tree.properties.editorId);
                return;
              }
              const id = event.features?.[0]?.properties?.id;
              if (typeof id === 'string' && data.plots.some((p) => p.id === id)) onSelect(id);
            }}
            interactiveLayerIds={['parcels-fill']}
            cursor={drawing || (onPlacementPin && satellite?.visible) ? 'crosshair' : undefined}
            onError={(event) => {
              if (event.error?.name === 'AbortError') return;
              if (satellite) {
                const imagery = event as typeof event & {
                  sourceId?: string;
                  tile?: { tileID: { canonical: SatelliteTile } };
                };
                const tile = imagery.tile?.tileID.canonical;
                if (
                  satellite.visible && !satellite.expired && imagery.sourceId === 'satellite' && tile &&
                  isAllowedTile(satellite.preview.bounds, satellite.preview.maxZoom, tile.z, tile.x, tile.y)
                ) {
                  if (openingTiles.current?.preview !== satellite.preview)
                    openingTiles.current = { preview: satellite.preview, loaded: new Set(), failed: true };
                  else openingTiles.current.failed = true;
                  onImageryError?.(tile);
                }
              } else setFallback(true);
            }}
            dragRotate
            touchZoomRotate
            touchPitch
            cooperativeGestures={false}
            keyboard
            style={{ width: '100%', height: '100%' }}
          >
            {landscaping && grass && <GrassSurface surfaces={grass.surfaces} />}
            <Source id="plan-roads" type="geojson" data={scene.roads}>
              <Layer id="plan-roads-fill" type="fill"
                paint={{ 'fill-color': palette.road, 'fill-opacity': placementOpacity }} />
            </Source>
            <Source id="plan-road-edges" type="geojson" data={scene.roadEdges ?? scene.roads}>
              <Layer
                id="plan-roads-casing"
                type="line"
                paint={{ 'line-color': palette.roadShadow, 'line-width': 3, 'line-opacity': 0.7 }}
              />
              <Layer
                id="plan-roads-line"
                type="line"
                paint={{ 'line-color': palette.roadEdge, 'line-width': 0.85 }}
              />
            </Source>
            <Source id="plan-amenities" type="geojson" data={scene.amenities}>
              <Layer
                id="plan-amenities-fill"
                type="fill"
                paint={{ 'fill-color': palette.amenity, 'fill-opacity': placementOpacity }}
              />
              <Layer
                id="plan-amenities-line"
                type="line"
                paint={{ 'line-color': palette.amenityEdge, 'line-width': 1 }}
              />
            </Source>
            <Source id="plan-parcels" type="geojson" data={parcels}>
              <Layer
                id="parcels-fill"
                type="fill"
                paint={{
                  'fill-color': showStatus
                    ? ['coalesce', ['get', 'inventoryColor'], palette.plot]
                    : palette.plot,
                  'fill-opacity': matches
                    ? [
                        'case',
                        [
                          'any',
                          ['==', ['get', 'id'], selected ?? ''],
                          ['in', ['get', 'id'], ['literal', matches]],
                        ],
                        placementOpacity,
                        0.22 * placementOpacity,
                      ]
                    : placementOpacity,
                }}
              />
              <Layer
                id="parcels-edge"
                type="line"
                paint={{
                  'line-color': palette.plotEdge,
                  'line-width': 0.85,
                  'line-opacity': matches
                    ? ['case', ['in', ['get', 'id'], ['literal', matches]], 1, 0.3]
                    : 1,
                }}
              />
              <Layer
                id="parcel-selected-halo"
                type="line"
                filter={['==', ['get', 'id'], selected ?? '']}
                paint={{ 'line-color': palette.selected, 'line-width': 7, 'line-opacity': 0.35 }}
              />
              <Layer
                id="parcel-selected-outline"
                type="line"
                filter={['==', ['get', 'id'], selected ?? '']}
                paint={{ 'line-color': palette.selectedEdge, 'line-width': 2.2 }}
              />
            </Source>
            <SitePresentationLayer
              site={scene.site}
              landscaping={landscaping}
              perspective={perspective}
            />
            {landscaping && grass?.label && (
              <Marker longitude={grass.label[0]} latitude={grass.label[1]} anchor="center">
                <span className={artworkStyles.landscaping}>{landscapingLabel}</span>
              </Marker>
            )}
            {landscaping && placedArtwork && (
              <PlacedAssetsLayer artwork={placedArtwork} perspective={perspective} />
            )}
            {assetSelection && !drawing && editorItems?.map((asset) => {
              let point: Point;
              try { point = scene.toDisplay(asset.point); }
              catch { return null; }
              return (
                <Marker key={asset.id} longitude={point[0]} latitude={point[1]} anchor={asset.tree ? 'center' : 'bottom'}
                  draggable={Boolean(asset.draggable && assetSelection.onMoveEnd)}
                  onDragStart={asset.tree ? undefined : () => assetSelection.onSelect(asset.id)}
                  onDrag={({ lngLat }) =>
                    assetSelection.onMove?.(asset.id, scene.fromDisplay([lngLat.lng, lngLat.lat]))
                  }
                  onDragEnd={({ lngLat }) =>
                    assetSelection.onMoveEnd?.(asset.id, scene.fromDisplay([lngLat.lng, lngLat.lat]))
                  }
                >
                  <button type="button" className={asset.tree ? studioStyles.treePick : studioStyles.assetMarker}
                    aria-pressed={assetSelection.selectedId === asset.id || assetSelection.selectedTreeIds?.includes(asset.id) === true}
                    aria-label={asset.label}
                    onClick={(event) => { event.stopPropagation(); assetSelection.onSelect(asset.id); }}>
                    {asset.marker}
                  </button>
                </Marker>
              );
            })}
            {placement && editingPlacement && placementEdit?.onMove && !onPlacementPin && (
              <Marker longitude={placement.longitude} latitude={placement.latitude}
                draggable onDrag={(event) => placementEdit.onMove?.({
                  ...placementEdit.transform, longitude: event.lngLat.lng, latitude: event.lngLat.lat,
                })}>
                <span className={adjustmentStyles.handle} role="img" aria-label="Drag to move layout">
                  <Move size={16} aria-hidden="true" /> Move layout
                </span>
              </Marker>
            )}
            {context && (!nearbyVisible || adjustingPhaseTwo) && (
              <SiteContextLayer
                context={context}
                visibleLabels={adjustingPhaseTwo ? [] : referenceLabels}
                visibleRoadLabels={adjustingPhaseTwo ? [] : featureLabels}
                phaseThreeMouth={phaseThreeMouth}
                phaseThreeLabel={phaseThreeLabel}
                landscaping={landscaping}
                perspective={perspective}
                showStatus={showStatus}
                statusColors={statusColors}
                opacity={adjustingPhaseTwo ? adjustment.opacity / 100 : undefined}
              />
            )}
            {draft && (
              <Marker
                longitude={draft.longitude}
                latitude={draft.latitude}
                draggable
                onDrag={({ lngLat }) =>
                  adjustment.setDraft(
                    (current) =>
                      current && { ...current, longitude: lngLat.lng, latitude: lngLat.lat },
                  )
                }
              >
                <span className={adjustmentStyles.handle}>
                  <Move size={16} aria-hidden="true" /> Move Phase 2
                </span>
              </Marker>
            )}
            {approachSign && !intro.stage && !nearbyVisible && !editingPlacement && !assetSelection && (
              <Marker
                longitude={approachSign[0]}
                latitude={approachSign[1]}
                anchor="bottom"
                offset={[0, -5]}
                style={{ pointerEvents: 'none' }}
              >
                <span className={siteContextStyles.phase}>{sahyadriRoadLabel}</span>
              </Marker>
            )}
            <PlanArtworkLayer
              prefix="buyer-art"
              artwork={artwork}
              landscaping={landscaping}
              automaticTrees={decoration?.automaticTrees}
              amenityLandscaping={landscaping && !scene.amenityAssets.assets.length}
              perspective={perspective}
              visibleLabels={featureLabels}
              reverseRoadLabels={shreeGaneshRoadLabelDirections(geometry, decoration?.roadLabels)}
              roadLabelScreenAngle={shivShrustiRoadLabelAngle}
              onRoadLabelSelect={assetSelection?.onRoadLabelSelect}
              selectedRoadLabel={assetSelection?.selectedId}
              onAmenities={drawing ? undefined : onAmenities}
              amenityHeaders={scene.amenityAssets.headers}
            />
            {drawingData && (
              <Source id="layout-drawing-preview" type="geojson" data={drawingData}>
                <Layer id="layout-drawing-line" type="line"
                  filter={['==', ['geometry-type'], 'LineString']}
                  paint={{ 'line-color': '#f9d679', 'line-width': 3 }} />
                <Layer id="layout-drawing-points" type="circle"
                  filter={['==', ['geometry-type'], 'Point']}
                  paint={{ 'circle-color': ['case', ['==', ['get', 'tree'], true], '#a4d793', '#f9d679'], 'circle-radius': 5,
                    'circle-stroke-color': '#222825', 'circle-stroke-width': 1 }} />
              </Source>
            )}
            {drawing?.onMovePoint && drawing.points.map((point, index) => {
              const [longitude, latitude] = scene.toDisplay(point);
              return (
                <Marker key={index} longitude={longitude} latitude={latitude} anchor="center" draggable
                  onDrag={({ lngLat }) => drawing.onMovePoint?.(index, scene.fromDisplay([lngLat.lng, lngLat.lat]))}
                  onDragEnd={({ lngLat }) => drawing.onMovePoint?.(index, scene.fromDisplay([lngLat.lng, lngLat.lat]))}>
                  <button type="button" className={adjustmentStyles.handle}
                    aria-label={drawing.handles?.[index]}
                    onClick={(event) => event.stopPropagation()}>
                    {index + 1}
                  </button>
                </Marker>
              );
            })}
            {landscaping && (
              <AmenityAssetsLayer
                artwork={scene.amenityAssets}
                visibleAssets={amenityVisibility.assets}
                visibleLabels={amenityVisibility.labels}
                perspective={perspective}
                onAmenities={onAmenities}
              />
            )}
            {scene.labels
              .filter((p) => p.id === selected || labels.includes(p.id))
              .map((p) => {
                const area = areaLabels.includes(p.id) ? plotAreas.get(p.id) : undefined;
                return (
                <Marker
                  key={p.id}
                  longitude={p.position[0]}
                  latitude={p.position[1]}
                  pitchAlignment={area ? 'viewport' : 'map'}
                  rotationAlignment={area ? 'viewport' : 'map'}
                >
                  <button
                    className={area ? `${chrome.plotLabel} ${chrome.plotLabelWithArea}` : chrome.plotLabel}
                    data-muted={Boolean(matches && !matches.includes(p.id) && selected !== p.id)}
                    aria-label={area ? `Plot ${p.label}, ${area}` : `Plot ${p.label}`}
                    aria-pressed={selected === p.id}
                    onClick={(e) => {
                      if (onPlacementPin || drawing || assetSelection?.trees) return;
                      e.stopPropagation();
                      onSelect(p.id);
                    }}
                    style={onPlacementPin || drawing || assetSelection?.trees ? { pointerEvents: 'none' } : undefined}
                  >
                    {saved.includes(p.id) && (
                      <Bookmark size={9} fill="currentColor" aria-hidden="true" />
                    )}
                    <span>{p.label}</span>
                    {area && <span className={chrome.plotArea}>{area}</span>}
                  </button>
                </Marker>
                );
              })}
            {selectedCard && selectedLabel && (
              <Popup
                ref={plotPopup}
                longitude={selectedLabel.position[0]}
                latitude={selectedLabel.position[1]}
                anchor="bottom"
                offset={plotPopupOffset}
                closeButton={false}
                closeOnClick={false}
                focusAfterOpen={false}
                maxWidth="240px"
                className={cardStyles.popup}
              >
                {selectedCard}
              </Popup>
            )}
            {!intro.stage && nearbyVisible && onNearbySelect && (
              <NearbyMapMarkers
                places={nearbyPlaces}
                site={{
                  name: data.project.name,
                  position: [
                    (scene.bounds[0][0] + scene.bounds[1][0]) / 2,
                    (scene.bounds[0][1] + scene.bounds[1][1]) / 2,
                  ],
                }}
                selected={nearbySelection?.id ?? null}
                onSelect={onNearbySelect}
              />
            )}
          </Map>
        )}
      </div>
      {intro.stage && (
        <div className={introStyles.overlay} data-map-intro={intro.stage}>
          {intro.stage !== 'preview' && (
            <>
              <p className={introStyles.title} aria-hidden="true">{data.project.name}</p>
              <button className={introStyles.skip} type="button" onClick={intro.skip}>
                Skip introduction
              </button>
            </>
          )}
        </div>
      )}
      {adjustment.enabled &&
        context &&
        !fallback &&
        (adjustingPhaseTwo || (satellite?.visible && !satellite.expired)) && (
          <PhaseTwoAdjustment
            adjustment={adjustment}
            onStart={() => {
              onExplore?.();
              if (nearbySelection) onNearbyClose?.();
              const current = adjustment.start();
              map.current?.easeTo({
                center: [current.longitude, current.latitude],
                zoom: 19.2,
                pitch: 0,
                bearing: 0,
                duration: reduced ? 0 : 350,
              });
            }}
          />
        )}
      {fallback && selectedCard && <div className={cardStyles.fallbackCard}>{selectedCard}</div>}
      <MapCompass
        needle={compassNeedle}
        geographic={Boolean(placement)}
        disabled={fallback}
        onReset={() => {
          onExplore?.();
          map.current?.rotateTo(0, { duration: reduced ? 0 : 250 });
        }}
      />
      <MapCameraControls
        disabled={fallback}
        perspectiveEnabled={data.project.perspective_enabled}
        pitch={camera.pitch}
        bearing={camera.bearing}
        onPerspective={togglePerspective}
        onZoom={(direction) =>
          map.current?.zoomTo((map.current?.getZoom() ?? 0) + direction, {
            duration: reduced ? 0 : 180,
          })
        }
        onFit={() => {
          if (nearbySelection && onNearbyClose) onNearbyClose();
          else fit();
        }}
        onCamera={(next) => {
          onExplore?.();
          map.current?.jumpTo(next);
        }}
        onExplore={onExplore}
      />
      {nearbySelection && onNearbySelect && onNearbyClose && (
        <NearbyMapBar
          places={nearbyPlaces}
          selected={nearbySelection.id}
          onSelect={onNearbySelect}
          onClose={onNearbyClose}
        />
      )}
      {satellite?.visible && !satellite.expired && !fallback && (
        <footer className={styles.mapAttribution}>
          <img src="/attribution/google-maps-white.svg" alt="Google Maps" height={16} />
          <details>
            <summary>Data sources</summary>
            <p>{satellite.copyright}</p>
            <a
              href="https://cloud.google.com/maps-platform/terms"
              target="_blank"
              rel="noopener noreferrer"
            >
              Terms
            </a>{' '}
            ·{' '}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
              Privacy
            </a>
          </details>
        </footer>
      )}
      <details className={chrome.mapNote}>
        <summary>
          {placement ? 'Approximate placement' : 'Illustrated layout'} · Landscaping illustrative
        </summary>
        <p>
          <strong>Illustrative map:</strong> This interactive map is provided for general
          information. Plot boundaries, dimensions, roads, levels and other features are
          approximate and may differ from approved plans or actual site conditions. The map is not
          a survey, legal document or offer. Verify all details against current approved plans and
          documents, and directly with the developer, before making a decision.
        </p>
      </details>
    </>
  );
}
