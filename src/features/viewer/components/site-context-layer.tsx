import { useMemo } from 'react';
import { Layer, Marker, Source } from 'react-map-gl/maplibre';
import type { SiteContext } from '../site-context';
import styles from '../site-context.module.css';
import { phaseRoadJunction, siteAccessGeometry } from '../site-access-geometry';
import { planPalette, type PlotStatusColors } from '../palette';
import { PlanArtworkLayer } from './plan-artwork-layer';
import { MapExtrusions } from './map-extrusions';
import type { Point } from '@/lib/geometry';

export function SiteContextLayer({
  context,
  visibleLabels,
  visibleRoadLabels,
  phaseThreeMouth,
  phaseThreeLabel,
  landscaping,
  perspective,
  showStatus,
  statusColors,
  opacity,
}: {
  context: SiteContext;
  visibleLabels: string[];
  visibleRoadLabels: string[];
  phaseThreeMouth?: [Point, Point];
  phaseThreeLabel?: Point;
  landscaping: boolean;
  perspective: boolean;
  showStatus: boolean;
  statusColors: PlotStatusColors;
  opacity?: number;
}) {
  const access = useMemo(() => siteAccessGeometry(context), [context]);
  const junction = useMemo(
    () => phaseThreeMouth && phaseRoadJunction(context, phaseThreeMouth),
    [context, phaseThreeMouth],
  );
  const artwork = useMemo(() => {
    const details = context.phaseTwo.artwork;
    return {
      ...details,
      lanes: {
        ...details.lanes,
        features: junction ? [...details.lanes.features, junction.lanes] : details.lanes.features,
      },
    };
  }, [context, junction]);
  return (
    <>
      <Source id="site-entrance-access" type="geojson" data={access.road}>
        <Layer
          id="site-entrance-access-fill"
          type="fill"
          paint={{ 'fill-color': planPalette.road, 'fill-opacity': opacity ?? 0.96 }}
        />
      </Source>
      <Source id="phase-two-roads" type="geojson" data={context.phaseTwo.roads}>
        <Layer
          id="phase-two-road-surface"
          type="fill"
          paint={{ 'fill-color': planPalette.road, 'fill-opacity': opacity ?? 0.96 }}
        />
        <Layer
          id="phase-two-road-edge"
          type="line"
          paint={{ 'line-color': planPalette.roadEdge, 'line-width': 0.85 }}
        />
      </Source>
      {junction && (
        <>
          <Source id="phase-road-junction" type="geojson" data={junction.road}>
            <Layer
              id="phase-road-junction-fill"
              type="fill"
              paint={{ 'fill-color': planPalette.road, 'fill-opacity': opacity ?? 0.96 }}
            />
          </Source>
          <Source id="phase-road-junction-edges" type="geojson" data={junction.edges}>
            <Layer
              id="phase-road-junction-edge"
              type="line"
              layout={{ 'line-join': 'miter' }}
              paint={{ 'line-color': planPalette.roadEdge, 'line-width': 0.85 }}
            />
          </Source>
        </>
      )}
      <PlanArtworkLayer
        prefix="phase-two-road-art"
        artwork={artwork}
        visibleLabels={visibleRoadLabels}
        landscaping={landscaping && opacity === undefined}
        perspective={perspective}
        opacity={opacity === undefined ? 1 : 0.35}
      />
      <Source id="phase-two-plots" type="geojson" data={context.phaseTwo.plots}>
        <Layer
          id="phase-two-plot-fill"
          type="fill"
          paint={{
            'fill-color':
              showStatus && opacity === undefined
                ? statusColors[context.phaseTwo.status]
                : '#bbc8c2',
            'fill-opacity': opacity ?? 0.9,
          }}
        />
        <Layer
          id="phase-two-plot-edge"
          type="line"
          paint={{ 'line-color': opacity === undefined ? '#34423e' : '#f4d68f', 'line-width': 1 }}
        />
      </Source>
      {opacity === undefined ? (
        <>
          <Source id="main-gate-paving" type="geojson" data={access.artwork.paving}>
            <Layer
              id="main-gate-threshold"
              type="fill"
              paint={{ 'fill-color': ['get', 'color'] }}
            />
          </Source>
          <MapExtrusions id="main-gate-structure" volumes={access.artwork.structure} />
        </>
      ) : (
        <Source id="main-gate-alignment" type="geojson" data={access.gate}>
          <Layer
            id="main-gate-alignment-line"
            type="line"
            paint={{ 'line-color': '#ffe073', 'line-width': 3, 'line-dasharray': [2, 1] }}
          />
        </Source>
      )}
      <Marker
        longitude={context.phaseTwo.phaseLabel[0]}
        latitude={context.phaseTwo.phaseLabel[1]}
        anchor="bottom"
        style={{ pointerEvents: 'none' }}
      >
        <span className={styles.phase}>
          Phase 2 <span className={styles.soldOut}>Sold out</span>
        </span>
      </Marker>
      {phaseThreeLabel && (
        <Marker
          longitude={phaseThreeLabel[0]}
          latitude={phaseThreeLabel[1]}
          anchor="bottom"
          offset={[0, -12]}
          style={{ pointerEvents: 'none' }}
        >
          <span className={styles.phase}>Phase 3</span>
        </Marker>
      )}
      {context.phaseTwo.labels
        .filter(({ label }) => visibleLabels.includes(label))
        .map(({ label, position }) => (
          <Marker
            key={label}
            longitude={position[0]}
            latitude={position[1]}
            style={{ pointerEvents: 'none' }}
          >
            <span className={styles.plot}>{label}</span>
          </Marker>
        ))}
      <Marker
        longitude={context.entrance[0]}
        latitude={context.entrance[1]}
        anchor="bottom"
        style={{ pointerEvents: 'none' }}
      >
        <span className={styles.gate} title="Illustrative gate at the marked entrance">
          <strong>Main entrance</strong>
        </span>
      </Marker>
    </>
  );
}
