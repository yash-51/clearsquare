'use client';
import { useMemo } from 'react';
import { Source, Layer, Marker } from 'react-map-gl/maplibre';
import { Move } from 'lucide-react';
import type { PreparedLayout } from '@/features/layouts/validation';
import { placeLayout, type PlacementTransform } from '@/features/alignment/visual-model';
import styles from '../satellite.module.css';
import { createLayoutProjection } from '@/features/alignment/visual-model';
import { createPlanArtwork } from '@/features/viewer/plan-artwork';
import { PlanArtworkLayer } from '@/features/viewer/components/plan-artwork-layer';
import { planPalette } from '@/features/viewer/palette';
export type PlacementOverlay = {
  layout: PreparedLayout;
  transform: PlacementTransform;
  opacity: number;
  outlineOnly?: boolean;
  editable: boolean;
  locked?: boolean;
  onMove: (longitude: number, latitude: number) => void;
  onMoveStart: () => void;
};

export function SatelliteOverlay({ placement }: { placement: PlacementOverlay }) {
  const overlay = useMemo(
    () => placeLayout(placement.layout, placement.transform),
    [placement.layout, placement.transform],
  );
  const artwork = useMemo(
    () =>
      createPlanArtwork(
        placement.layout.features,
        createLayoutProjection(placement.layout, placement.transform),
      ),
    [placement.layout, placement.transform],
  );
  return (
    <>
      <Source id="prepared-layout" type="geojson" data={overlay.geometry}>
        <Layer
          id="prepared-layout-fill"
          type="fill"
          paint={{
            'fill-color': [
              'match',
              ['get', 'kind'],
              'road',
              planPalette.road,
              'amenity',
              planPalette.amenity,
              'boundary',
              '#ffffff',
              planPalette.plot,
            ],
            'fill-opacity': placement.outlineOnly
              ? 0
              : ['case', ['==', ['get', 'kind'], 'boundary'], 0, placement.opacity],
          }}
        />
        <Layer
          id="prepared-layout-lines"
          type="line"
          paint={{
            'line-color': placement.outlineOnly ? '#fff4a3' : planPalette.plotEdge,
            'line-width': ['case', ['==', ['get', 'kind'], 'boundary'], 3, 1.5],
            'line-opacity': Math.max(0.35, placement.opacity),
          }}
        />
      </Source>
      {!placement.outlineOnly && (
        <PlanArtworkLayer prefix="placement-art" artwork={artwork} opacity={placement.opacity} />
      )}
      {overlay.labels.features.slice(0, 100).map((feature, index) => (
        <Marker
          key={index}
          longitude={feature.geometry.coordinates[0]}
          latitude={feature.geometry.coordinates[1]}
          style={{ pointerEvents: 'none' }}
        >
          <span className={styles.plotLabel}>{feature.properties.label}</span>
        </Marker>
      ))}
      {placement.editable && (
        <Marker
          longitude={placement.transform.longitude}
          latitude={placement.transform.latitude}
          draggable={placement.editable}
          onDragStart={placement.onMoveStart}
          onDragEnd={(event) => placement.onMove(event.lngLat.lng, event.lngLat.lat)}
          onDrag={(event) => placement.onMove(event.lngLat.lng, event.lngLat.lat)}
        >
          <span
            className={styles.moveHandle}
            title="Drag this handle to move the whole layout"
            role="img"
            aria-label="Move whole layout"
          >
            <Move size={20} />
          </span>
        </Marker>
      )}
    </>
  );
}
