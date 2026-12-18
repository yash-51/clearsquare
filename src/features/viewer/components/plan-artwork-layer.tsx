'use client';

import { sahyadriInternalRoadKey } from '../sahyadri-approach';
import { Layer, Marker, Source } from 'react-map-gl/maplibre';
import type { createPlanArtwork } from '../plan-artwork';
import { planPalette } from '../palette';
import styles from '../plan-artwork.module.css';
import type { Point } from '@/lib/geometry';
import { MapTrees } from './map-trees';

export function PlanArtworkLayer({
  artwork,
  prefix,
  visibleLabels,
  opacity = 1,
  landscaping = true,
  amenityLandscaping = landscaping,
  automaticTrees = true,
  perspective = false,
  onAmenities,
  onRoadLabelSelect,
  reverseRoadLabels,
  roadLabelScreenAngle,
  selectedRoadLabel,
  amenityHeaders = {},
}: {
  artwork: ReturnType<typeof createPlanArtwork>;
  prefix: string;
  visibleLabels?: string[];
  opacity?: number;
  landscaping?: boolean;
  amenityLandscaping?: boolean;
  automaticTrees?: boolean;
  perspective?: boolean;
  onAmenities?: () => void;
  onRoadLabelSelect?: (id: string) => void;
  reverseRoadLabels?: ReadonlySet<string>;
  roadLabelScreenAngle?: (label: ReturnType<typeof createPlanArtwork>['labels'][number]) => number | undefined;
  selectedRoadLabel?: string;
  amenityHeaders?: Record<string, Point>;
}) {
  const manualRoadStyle = reverseRoadLabels
    ? `${styles.road} ${styles.manualRoad} ${styles.emphasizedRoad}`
    : `${styles.road} ${styles.manualRoad}`;
  return (
    <>
      <Source id={`${prefix}-lanes`} type="geojson" data={artwork.lanes}>
        <Layer
          id={`${prefix}-lane-lines`}
          type="line"
          filter={['!=', ['get', 'manual'], true]}
          paint={{
            'line-color': planPalette.roadMarking,
            'line-width': ['case', ['==', ['get', 'paired'], true], 1.5, 1],
            'line-dasharray': [4, 7],
            'line-opacity': [
              'case',
              ['==', ['get', 'paired'], true],
              opacity * 0.8,
              opacity * 0.48,
            ],
          }}
        />
        {artwork.lanes.features.some((line) => line.properties?.manual === true) && (
          <Layer
            id={`${prefix}-manual-lane-lines`}
            type="line"
            filter={['==', ['get', 'manual'], true]}
            layout={{ 'line-join': 'round' }}
            paint={{
              'line-color': '#fff5da',
              'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1.55, 21, 2.25],
              'line-dasharray': [2.8, 2.8],
              'line-opacity': opacity * 0.96,
            }}
          />
        )}
      </Source>
      {amenityLandscaping && (
        <>
          <Source id={`${prefix}-gardens`} type="geojson" data={artwork.gardens}>
            <Layer
              id={`${prefix}-garden-fill`}
              type="fill"
              paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': opacity }}
            />
          </Source>
          <MapTrees
            id={`${prefix}-trees`}
            artwork={artwork}
            perspective={perspective}
            opacity={opacity}
          />
        </>
      )}
      {landscaping && automaticTrees && (
        <MapTrees
          id={`${prefix}-roadside-trees`}
          artwork={artwork.vergePlanting}
          perspective={perspective}
          opacity={opacity}
        />
      )}
      {artwork.labels
        .filter((label) => !visibleLabels || visibleLabels.includes(label.id))
        .map((label) => {
          const screenAngle = roadLabelScreenAngle?.(label);
          const compactRoad = screenAngle === undefined ? "" : styles.compactRoad;
          return (
            <Marker
              key={label.id}
              longitude={(amenityHeaders[label.id] ?? label.position)[0]}
              latitude={(amenityHeaders[label.id] ?? label.position)[1]}
              rotation={
                screenAngle ?? (label.kind === 'road'
                  ? label.rotation +
                    (label.approachWidth ||
                    label.id === sahyadriInternalRoadKey ||
                    reverseRoadLabels?.has(label.id)
                      ? 180
                      : 0)
                  : 0)
              }
              rotationAlignment={label.kind === 'road' && screenAngle === undefined ? 'map' : 'viewport'}
              pitchAlignment={label.kind === 'road' && screenAngle === undefined ? 'map' : 'viewport'}
              anchor={label.kind === 'amenity' && perspective ? 'bottom' : 'center'}
              offset={label.kind === 'amenity' && perspective ? [0, -12] : undefined}
              style={{
                pointerEvents:
                  (label.kind === 'amenity' && onAmenities) || (label.manual && onRoadLabelSelect)
                    ? 'auto'
                    : 'none',
              }}
            >
              {label.kind === 'amenity' && onAmenities ? (
                <button
                  className={styles.amenity}
                  onClick={(event) => {
                    event.stopPropagation();
                    onAmenities();
                  }}
                  aria-label="View amenities and completion status"
                >
                  Amenities <span aria-hidden="true">↗</span>
                </button>
              ) : label.manual && onRoadLabelSelect ? (
                <button
                  type="button"
                  className={`${manualRoadStyle} ${label.approachWidth ? styles.approachWidth : ''} ${styles.editableRoad} ${compactRoad}`}
                  aria-label={`Select road label ${label.text}`}
                  aria-pressed={selectedRoadLabel === label.id}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRoadLabelSelect(label.id);
                  }}
                >
                  {label.text}
                </button>
              ) : (
                <span
                  className={
                    label.kind === 'road'
                      ? label.manual
                        ? `${manualRoadStyle} ${label.approachWidth ? styles.approachWidth : ''} ${compactRoad}`
                        : label.larger
                          ? `${styles.road} ${styles.largerRoad} ${compactRoad}`
                          : `${styles.road} ${compactRoad}`
                      : styles.amenity
                  }
                  title={label.text}
                >
                  {label.kind === 'road' ? label.text : 'Amenities'}
                </span>
              )}
            </Marker>
          );
        })}
    </>
  );
}
