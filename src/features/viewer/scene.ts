import type { FeatureCollection, LineString, Polygon } from 'geojson';
import { polygonCentroid, type Point } from '@/lib/geometry';
import { inventoryColors } from '@/features/inventory/model';
import type { ViewerData } from './model';
import {
  createLayoutProjection,
  createLayoutUnprojection,
  type PlacementTransform,
} from '@/features/alignment/visual-model';
import { createPlanArtwork, sahyadriApproachRoadKey } from './plan-artwork';
import {
  sahyadriApproachEdges,
  sahyadriApproachRing,
  sahyadriGateOpening,
  sahyadriInternalRoadKey,
  widenSahyadriGateRoad,
} from './sahyadri-approach';
import { createSitePresentation, matchesCrystalCity } from './site-presentation';
import { createAmenityAssets } from './amenity-assets';
import { shreeGaneshArtworkGuide } from './shree-ganesh-artwork';

/** A bounded local display scene at an arbitrary origin, NOT geographic placement. */
export function createPlanScene(data: ViewerData, placement?: PlacementTransform) {
  const points = [...data.plots.map((p) => p.ring), ...data.features.map((f) => f.ring)].flat();
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const minX = Math.min(...xs),
    minY = Math.min(...ys),
    maxX = Math.max(...xs),
    maxY = Math.max(...ys);
  const width = Math.max(1, maxX - minX),
    height = Math.max(1, maxY - minY);
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  // Normalize display extent only. Source areas/units remain independent.
  const scale = 800 / Math.max(width, height);
  const metresPerUnit = placement
    ? placement.span_metres / Math.max(maxX - minX, maxY - minY)
    : scale;
  const localDisplay = ([x, y]: Point): Point => {
    const east = (x - cx) * scale,
      north = (data.coordinates.yAxis === 'down' ? cy - y : y - cy) * scale;
    return [
      ((east / 6378137) * 180) / Math.PI,
      (Math.atan(Math.sinh(north / 6378137)) * 180) / Math.PI,
    ];
  };
  const localLayout = {
    features: data.features,
    plots: data.plots.map((p) => ({
      key: p.id,
      label: p.label,
      kind: p.kind,
      ring: p.ring,
      source_area: p.sourceArea,
      area_unit: p.sourceUnit,
      aliases: p.aliases,
      note: p.note,
    })),
    y_axis: data.coordinates.yAxis,
  };
  const toDisplay = placement ? createLayoutProjection(localLayout, placement) : localDisplay;
  const fromDisplay = placement
    ? createLayoutUnprojection(localLayout, placement)
    : ([longitude, latitude]: Point): Point => [
        cx + (longitude * (Math.PI / 180) * 6378137) / scale,
        cy +
          ((data.coordinates.yAxis === 'down' ? -1 : 1) *
            Math.asinh(Math.tan((latitude * Math.PI) / 180)) *
            6378137) /
            scale,
      ];
  const toSvg = ([x, y]: Point): Point => [x, data.coordinates.yAxis === 'up' ? -y : y];
  const collection = (
    objects: {
      id: string;
      ring: Point[];
      label: string;
      status?: import('@/features/inventory/model').InventoryStatus;
    }[],
  ): FeatureCollection<Polygon> => ({
    type: 'FeatureCollection',
    features: objects.map((o) => {
      const ring = o.ring.map(toDisplay);
      const winding = ring.reduce((sum, p, i) => {
        const next = ring[(i + 1) % ring.length];
        return sum + p[0] * next[1] - next[0] * p[1];
      }, 0);
      if (winding < 0) ring.reverse();
      if (ring[0][0] !== ring.at(-1)?.[0] || ring[0][1] !== ring.at(-1)?.[1])
        ring.push([...ring[0]]);
      return {
        type: 'Feature',
        properties: {
          id: o.id,
          label: o.label,
          inventoryColor: inventoryColors[o.status ?? 'unknown'],
        },
        geometry: { type: 'Polygon', coordinates: [ring] },
      };
    }),
  });
  const hasApproach = data.features.some(
    ({ key, kind }) => kind === 'road' && key === sahyadriApproachRoadKey,
  );
  const displayFeatures = data.features.map((feature) => {
    if (!hasApproach || feature.kind !== 'road') return feature;
    if (feature.key === sahyadriApproachRoadKey) return { ...feature, ring: sahyadriApproachRing };
    if (feature.key === sahyadriInternalRoadKey)
      return { ...feature, ring: widenSahyadriGateRoad(feature.ring) };
    return feature;
  });
  const featureData = (kind: string) =>
    collection(displayFeatures.filter((f) => f.kind === kind).map((f) => ({ ...f, id: f.key })));
  const roads = featureData('road');
  const roadEdges: FeatureCollection<LineString> = {
    type: 'FeatureCollection',
    features: hasApproach
      ? displayFeatures
          .filter(({ kind }) => kind === 'road')
          .flatMap(({ key, ring }) => {
            const closed = [...ring];
            const samePoint = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.001;
            if (!samePoint(closed[0], closed[closed.length - 1])) closed.push(closed[0]);
            const [gateA, gateB] = sahyadriGateOpening;
            // Leave the joined gate edge open so neither road paints across the entrance.
            const seam =
              key === sahyadriInternalRoadKey
                ? closed.findIndex((a, i) => {
                    const b = closed[i + 1];
                    return (
                      b &&
                      ((samePoint(a, gateA) && samePoint(b, gateB)) ||
                        (samePoint(a, gateB) && samePoint(b, gateA)))
                    );
                  })
                : -1;
            const lines =
              key === sahyadriApproachRoadKey
                ? sahyadriApproachEdges
                : seam === -1
                  ? [closed]
                  : [[...closed.slice(seam + 1, -1), ...closed.slice(0, seam + 1)]];
            return lines.map((line) => ({
              type: 'Feature',
              properties: { id: key },
              geometry: { type: 'LineString', coordinates: line.map(toDisplay) },
            }));
          })
      : [],
  };
  // Keep the full approach in the projection, but frame the subdivision itself.
  const planFeatures = data.features.filter(
    ({ key, kind }) => kind !== 'road' || key !== sahyadriApproachRoadKey,
  );
  const framePoints =
    planFeatures.length === data.features.length
      ? points
      : [...data.plots, ...planFeatures].flatMap(({ ring }) => ring);
  const frameXs = framePoints.map(([x]) => x);
  const frameYs = framePoints.map(([, y]) => y);
  const frameMinX = Math.min(...frameXs);
  const frameMinY = Math.min(...frameYs);
  const frameMaxY = Math.max(...frameYs);
  const frameWidth = Math.max(1, Math.max(...frameXs) - frameMinX);
  const frameHeight = Math.max(1, frameMaxY - frameMinY);
  const projected = framePoints.map(toDisplay);
  const sw: Point = [
    Math.min(...projected.map((p) => p[0])),
    Math.min(...projected.map((p) => p[1])),
  ];
  const ne: Point = [
    Math.max(...projected.map((p) => p[0])),
    Math.max(...projected.map((p) => p[1])),
  ];
  return {
    toDisplay,
    displayFeatures,
    fromDisplay,
    metresPerUnit,
    toSvg,
    plots: collection(data.plots),
    roads,
    roadEdges: hasApproach ? roadEdges : null,
    amenities: featureData('amenity'),
    artwork: createPlanArtwork(
      data.features,
      toDisplay,
      metresPerUnit,
      matchesCrystalCity(data) ? undefined : data.plots.map(({ ring }) => ring),
      shreeGaneshArtworkGuide(data),
    ),
    amenityAssets: createAmenityAssets(data, toDisplay, metresPerUnit),
    site: createSitePresentation(data, toDisplay, metresPerUnit),
    bounds: [sw, ne] as [Point, Point],
    svgViewBox: `${frameMinX - frameWidth * 0.06} ${(data.coordinates.yAxis === 'up' ? -frameMaxY : frameMinY) - frameHeight * 0.06} ${frameWidth * 1.12} ${frameHeight * 1.12}`,
    labelSize: Math.max(frameWidth, frameHeight) / 85,
    labels: data.plots.map((p) => ({
      id: p.id,
      label: p.label,
      position: toDisplay(polygonCentroid(p.ring)),
      widthPoint: toDisplay([
        polygonCentroid(p.ring)[0] +
          (Math.max(...p.ring.map((v) => v[0])) - Math.min(...p.ring.map((v) => v[0]))) / 2,
        polygonCentroid(p.ring)[1],
      ]),
      svg: toSvg(polygonCentroid(p.ring)),
    })),
  };
}
