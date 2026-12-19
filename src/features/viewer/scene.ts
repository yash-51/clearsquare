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
  sahyadriJunctionCorners,
  widenSahyadriGateRoad,
} from './sahyadri-approach';
import { createSitePresentation, matchesCrystalCity } from './site-presentation';
import { createAmenityAssets } from './amenity-assets';
import { extendSupeKhurdRoad, shivShrustiOuterRoad } from './shivshrusti-approach';
import { shreeGaneshArtworkGuide } from './shree-ganesh-artwork';

const samePoint = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.001;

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
  const outerRoad = shivShrustiOuterRoad(data);
  const extendedRoad = outerRoad && extendSupeKhurdRoad(outerRoad);
  const displayFeatures = data.features.map((feature) => {
    if (extendedRoad && feature === outerRoad) return extendedRoad.feature;
    if (!hasApproach || feature.kind !== 'road') return feature;
    if (feature.key === sahyadriApproachRoadKey) return { ...feature, ring: sahyadriApproachRing };
    if (feature.key === sahyadriInternalRoadKey)
      return { ...feature, ring: widenSahyadriGateRoad(feature.ring) };
    return feature;
  });
  if (hasApproach) {
    const mainIndex = displayFeatures.findIndex(
      ({ kind, key }) => kind === 'road' && key === 'sahyadri-road-main',
    );
    const dpIndex = displayFeatures.findIndex(
      ({ kind, key }) => kind === 'road' && key === sahyadriInternalRoadKey,
    );
    if (mainIndex >= 0 && dpIndex >= 0) {
      const main = displayFeatures[mainIndex];
      const dp = displayFeatures[dpIndex];
      const [originalCorner, innerCorner, widenedCorner] = sahyadriJunctionCorners;
      // Walk each road's outside perimeter, skipping the diagonal where they meet.
      const perimeter = (ring: Point[], from: Point, to: Point) => {
        const vertices = ring.slice(0, -1);
        const start = vertices.findIndex((point) => samePoint(point, from));
        if (start < 0 || !samePoint(vertices[(start + 1) % vertices.length], to)) return null;
        const next = (start + 1) % vertices.length;
        return [...vertices.slice(next), ...vertices.slice(0, next)];
      };
      const mainOutside = perimeter(main.ring, originalCorner, innerCorner);
      const dpOutside = perimeter(dp.ring, innerCorner, widenedCorner);
      if (mainOutside && dpOutside) {
        dp.ring = [...mainOutside.slice(0, -1), ...dpOutside.slice(0, -1), mainOutside[0]];
        displayFeatures.splice(mainIndex, 1);
      }
    }
  }
  const featureData = (kind: string) =>
    collection(displayFeatures.filter((f) => f.kind === kind).map((f) => ({ ...f, id: f.key })));
  const roads = featureData('road');
  const roadEdges: FeatureCollection<LineString> = {
    type: 'FeatureCollection',
    features: hasApproach || extendedRoad
      ? displayFeatures
          .filter(({ kind }) => kind === 'road')
          .flatMap(({ key, ring }) => {
            const closed = [...ring];
            if (!samePoint(closed[0], closed[closed.length - 1])) closed.push(closed[0]);
            const [gateA, gateB] = sahyadriGateOpening;
            const roadFeatures = displayFeatures.filter(({ kind }) => kind === 'road');
            const sharedEdges = closed.slice(0, -1).flatMap((a, index) => {
              const b = closed[index + 1];
              const isShared = roadFeatures.some(({ key: otherKey, ring: otherRing }) => {
                if (otherKey === key) return false;
                const other = [...otherRing];
                if (!samePoint(other[0], other[other.length - 1])) other.push(other[0]);
                return other
                  .slice(0, -1)
                  .some(
                    (otherA, otherIndex) =>
                      samePoint(a, other[otherIndex + 1]) && samePoint(b, otherA),
                  );
              });
              return isShared ? [index] : [];
            });
            const gateSeam =
              key === sahyadriInternalRoadKey
                ? closed.findIndex((a, index) => {
                    const b = closed[index + 1];
                    return (
                      b &&
                      ((samePoint(a, gateA) && samePoint(b, gateB)) ||
                        (samePoint(a, gateB) && samePoint(b, gateA)))
                    );
                  })
                : -1;
            const omittedEdges = [
              ...new Set([...sharedEdges, ...(gateSeam >= 0 ? [gateSeam] : [])]),
            ].sort((a, b) => a - b);
            const pathsWithoutSeams = () => {
              if (!omittedEdges.length) return [closed];
              const vertexCount = closed.length - 1;
              return omittedEdges.map((seam, index) => {
                const nextSeam = omittedEdges[(index + 1) % omittedEdges.length];
                let vertex = (seam + 1) % vertexCount;
                const path = [closed[vertex]];
                while (vertex !== nextSeam) {
                  vertex = (vertex + 1) % vertexCount;
                  path.push(closed[vertex]);
                }
                return path;
              });
            };
            const lines =
              key === sahyadriApproachRoadKey ? sahyadriApproachEdges : pathsWithoutSeams();
            return lines
              .filter((line) => line.length > 1)
              .map((line) => ({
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
  const artwork = createPlanArtwork(
    data.features,
    toDisplay,
    metresPerUnit,
    matchesCrystalCity(data) ? undefined : data.plots.map(({ ring }) => ring),
    shreeGaneshArtworkGuide(data),
  );
  if (extendedRoad && outerRoad) {
    const key = outerRoad.key;
    artwork.lanes.features = artwork.lanes.features.filter((lane) => lane.properties?.key !== key);
    artwork.lanes.features.push({
      type: 'Feature',
      properties: { key, paired: true },
      geometry: { type: 'LineString', coordinates: extendedRoad.centreline.map(toDisplay) },
    });
    artwork.labels = artwork.labels.filter((label) => label.id !== key);
    const labelStart = toDisplay(extendedRoad.frontage(987.33));
    const labelEnd = toDisplay(extendedRoad.frontage(1556.14));
    const [first, last] = labelStart[0] <= labelEnd[0] ? [labelStart, labelEnd] : [labelEnd, labelStart];
    const rotation = Math.atan2(
      first[1] - last[1],
      (last[0] - first[0]) * Math.cos(((first[1] + last[1]) * Math.PI) / 360),
    ) * 180 / Math.PI;
    artwork.labels.push({
      id: key, kind: 'road', text: extendedRoad.feature.label, rotation: rotation + 180,
      position: toDisplay(extendedRoad.frontage(1298.3)),
      ends: [toDisplay(extendedRoad.frontage(700.98)), toDisplay(extendedRoad.frontage(1806.19))],
      manual: true,
    });
  }
  return {
    toDisplay,
    displayFeatures,
    fromDisplay,
    metresPerUnit,
    toSvg,
    plots: collection(data.plots),
    roads,
    roadEdges: hasApproach || extendedRoad ? roadEdges : null,
    amenities: featureData('amenity'),
    artwork,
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
