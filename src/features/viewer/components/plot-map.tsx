'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Map, { Layer, Marker, Source, type MapRef } from 'react-map-gl/maplibre';
import type { MapLayerMouseEvent, StyleSpecification } from 'maplibre-gl';
import * as maplibre from 'maplibre-gl';
import { Compass, Minus, Plus, RotateCcw, RotateCw, Maximize2, Move, Layers } from 'lucide-react';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  amenity,
  center,
  plotGeoJSON,
  plots,
  polygonFeature,
  project,
  roads,
  roadsGeoJSON,
  siteOutline,
  toLngLat,
  well,
  type Parcel,
} from '@/fixtures/crystal-city';

maplibre.setWorkerUrl(
  new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString(),
);

const planStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f0f1e9' } }],
};
const bounds = [toLngLat([150, 2870]), toLngLat([1950, 760])] as [
  [number, number],
  [number, number],
];
const limitSW = toLngLat([-2500, 5000]);
const limitNE = toLngLat([5000, -2000]);
const amenityData = polygonFeature(amenity, {});
const wellData = polygonFeature(well, {});
const siteData = polygonFeature(siteOutline, {});

type Props = {
  selected: Parcel | null;
  shortlisted: string[];
  matches: string[] | null;
  onSelect: (plot: Parcel) => void;
  onSatellite: () => void;
};
export default function PlotMap({ selected, shortlisted, matches, onSelect, onSatellite }: Props) {
  const map = useRef<MapRef>(null);
  const [pitched, setPitched] = useState(false);
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [bearing, setBearing] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    const canvas = document.createElement('canvas');
    if (!canvas.getContext('webgl2')) setUnavailable(true);
    return () => preference.removeEventListener('change', update);
  }, []);
  const duration = reducedMotion ? 0 : 650;
  const fit = useCallback(() => {
    map.current?.fitBounds(bounds, {
      padding: { top: 45, bottom: 68, left: 30, right: 60 },
      duration: reducedMotion ? 0 : 650,
      maxZoom: 20.8,
    });
  }, [reducedMotion]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(fit, 50);
    return () => clearTimeout(timer);
  }, [ready, fit]);
  const changePerspective = (pitch: boolean) => {
    setPitched(pitch);
    map.current?.easeTo({ pitch: pitch ? 52 : 0, bearing: pitch ? -22 : 0, duration });
  };
  const selectFromMap = (event: MapLayerMouseEvent) => {
    const id = event.features?.[0]?.properties?.id;
    const plot = plots.find((p) => p.id === id);
    if (plot) onSelect(plot);
  };
  useEffect(() => {
    if (!selected || !ready) return;
    const coordinates = toLngLat(center(selected.polygon));
    // Selection stays visible without zooming away from the surrounding plots.
    const compact = window.matchMedia('(max-width: 760px)').matches;
    map.current?.easeTo({
      center: coordinates,
      duration,
      zoom: map.current.getZoom(),
      offset: compact ? [0, -140] : [0, 0],
    });
  }, [selected, ready, duration]);
  const selectedId = selected?.id ?? '';

  return (
    <div className="map-frame" aria-label="Interactive Crystal City plot layout">
      <div className="map-topbar">
        <div className="segmented view-switch" aria-label="Map perspective">
          <button
            className={!pitched ? 'active' : ''}
            onClick={() => changePerspective(false)}
            aria-pressed={!pitched}
          >
            2D plan
          </button>
          <button
            className={pitched ? 'active' : ''}
            disabled={unavailable}
            onClick={() => changePerspective(true)}
            aria-pressed={pitched}
          >
            3D perspective
          </button>
        </div>
        <button className="satellite-button" onClick={onSatellite}>
          <Layers size={16} /> Satellite <span className="soon-dot" />
        </button>
      </div>
      {unavailable ? (
        <div className="fallback-map">
          <svg
            viewBox="130 760 1830 2120"
            role="img"
            aria-label="Overhead plan; interactive 3D is unavailable in this browser"
          >
            {roads.map((r, i) => (
              <polygon
                key={i}
                points={r.polygon.map((p) => p.join(',')).join(' ')}
                fill="#cbd0c6"
              />
            ))}
            <polygon points={amenity.map((p) => p.join(',')).join(' ')} fill="#b8cba9" />
            {plots.map((p) => (
              <g
                key={p.id}
                onClick={() => onSelect(p)}
                role="button"
                tabIndex={0}
                aria-label={`Select plot ${p.label}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(p);
                  }
                }}
              >
                <polygon
                  points={p.polygon.map((v) => v.join(',')).join(' ')}
                  fill={
                    p.id === selectedId
                      ? '#e4b88c'
                      : shortlisted.includes(p.id)
                        ? '#b5c8a9'
                        : '#e3e8d8'
                  }
                  stroke="#697964"
                  strokeWidth={3}
                />
                <text
                  x={center(p.polygon)[0]}
                  y={center(p.polygon)[1]}
                  dominantBaseline="central"
                  textAnchor="middle"
                  fontSize={28}
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
          <span className="fallback-note">2D mode · 3D needs WebGL support</span>
        </div>
      ) : (
        <Map
          ref={map}
          mapLib={maplibre}
          initialViewState={{ ...project.reference, zoom: 19.7, pitch: 0 }}
          mapStyle={planStyle}
          attributionControl={false}
          minZoom={17.5}
          maxZoom={22}
          maxPitch={65}
          maxBounds={[limitSW[0], limitSW[1], limitNE[0], limitNE[1]]}
          onLoad={() => {
            setReady(true);
          }}
          onClick={selectFromMap}
          interactiveLayerIds={['plot-fill']}
          onMoveEnd={(e) => setBearing(e.viewState.bearing)}
          touchPitch
          touchZoomRotate
          keyboard
          onError={() => setUnavailable(true)}
          cursor="grab"
          reuseMaps={false}
          style={{ width: '100%', height: '100%' }}
        >
          <Source id="site" type="geojson" data={siteData}>
            <Layer
              id="site-ground"
              type="fill"
              paint={{ 'fill-color': '#f9f8ef', 'fill-opacity': 0.9 }}
            />
            <Layer
              id="site-boundary"
              type="line"
              paint={{ 'line-color': '#859278', 'line-width': 1.5, 'line-dasharray': [3, 3] }}
            />
          </Source>
          <Source id="roads" type="geojson" data={roadsGeoJSON}>
            <Layer id="roads-fill" type="fill" paint={{ 'fill-color': '#c7cec1' }} />
            <Layer
              id="roads-edge"
              type="line"
              paint={{ 'line-color': '#bbc3b4', 'line-width': 1 }}
            />
          </Source>
          <Source id="amenity" type="geojson" data={amenityData}>
            <Layer id="amenity-fill" type="fill" paint={{ 'fill-color': '#b6cba7' }} />
            <Layer
              id="amenity-edge"
              type="line"
              paint={{ 'line-color': '#839d75', 'line-width': 1.5 }}
            />
          </Source>
          <Source id="plots" type="geojson" data={plotGeoJSON}>
            <Layer
              id="plot-fill"
              type="fill"
              paint={{
                'fill-color': [
                  'case',
                  ['==', ['get', 'id'], selectedId],
                  '#dfad78',
                  ['in', ['get', 'id'], ['literal', shortlisted]],
                  '#b1c8a3',
                  '#e6eadc',
                ],
                'fill-opacity': matches
                  ? ['case', ['in', ['get', 'id'], ['literal', matches]], 1, 0.25]
                  : 1,
              }}
            />
            <Layer
              id="plot-outline"
              type="line"
              paint={{
                'line-color': ['case', ['==', ['get', 'id'], selectedId], '#805421', '#7d8d73'],
                'line-width': ['case', ['==', ['get', 'id'], selectedId], 2.5, 1],
              }}
            />
          </Source>
          <Source id="well" type="geojson" data={wellData}>
            <Layer id="well-fill" type="fill" paint={{ 'fill-color': '#d3e6e1' }} />
            <Layer
              id="well-edge"
              type="line"
              paint={{ 'line-color': '#72a496', 'line-width': 1.5 }}
            />
          </Source>
          {plots.map((p) => {
            const [longitude, latitude] = toLngLat(center(p.polygon));
            return (
              <Marker
                key={p.id}
                longitude={longitude}
                latitude={latitude}
                pitchAlignment="map"
                rotationAlignment="map"
              >
                <button
                  className={`plot-label ${selectedId === p.id ? 'selected' : ''} ${matches && !matches.includes(p.id) ? 'muted' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(p);
                  }}
                  aria-label={`Select ${p.kind === 'group' ? 'plots' : 'plot'} ${p.label}, ${p.area} square feet`}
                >
                  {p.label}
                  {shortlisted.includes(p.id) && <span className="saved-dot" />}
                </button>
              </Marker>
            );
          })}
          {roads.map((r, i) => {
            const [longitude, latitude] = toLngLat(r.center);
            return (
              <Marker
                key={i}
                longitude={longitude}
                latitude={latitude}
                rotation={r.rotation}
                rotationAlignment="map"
                pitchAlignment="map"
              >
                <span className="road-label">{r.label}</span>
              </Marker>
            );
          })}
          <Marker
            longitude={toLngLat([1393, 2460])[0]}
            latitude={toLngLat([1393, 2460])[1]}
            rotationAlignment="map"
            pitchAlignment="map"
          >
            <span className="amenity-label">
              ♧
              <small>
                AMENITY
                <br />
                SPACE
              </small>
            </span>
          </Marker>
          <Marker
            longitude={toLngLat([1796, 897])[0]}
            latitude={toLngLat([1796, 897])[1]}
            rotationAlignment="map"
            pitchAlignment="map"
          >
            <span className="well-label">WELL</span>
          </Marker>
        </Map>
      )}
      {!unavailable && (
        <div className="map-tools" aria-label="Map controls">
          <button
            title="Reset north"
            aria-label="Reset north"
            onClick={() => map.current?.easeTo({ bearing: 0, duration })}
          >
            <span className="north-label">N</span>
            <Compass size={20} style={{ transform: `rotate(${-bearing}deg)` }} />
          </button>
          <span className="tool-separator" />
          <button
            aria-label="Zoom in"
            onClick={() => map.current?.zoomIn({ duration: reducedMotion ? 0 : 200 })}
          >
            <Plus size={18} />
          </button>
          <button
            aria-label="Zoom out"
            onClick={() => map.current?.zoomOut({ duration: reducedMotion ? 0 : 200 })}
          >
            <Minus size={18} />
          </button>
          <span className="tool-separator" />
          <button
            aria-label="Rotate left"
            onClick={() => map.current?.rotateTo(map.current.getBearing() - 30, { duration })}
          >
            <RotateCcw size={17} />
          </button>
          <button
            aria-label="Rotate right"
            onClick={() => map.current?.rotateTo(map.current.getBearing() + 30, { duration })}
          >
            <RotateCw size={17} />
          </button>
          <button aria-label="Fit entire project" title="Fit entire project" onClick={fit}>
            <Maximize2 size={17} />
          </button>
        </div>
      )}
      <div className="map-legend">
        <span>
          <i /> Unconfirmed
        </span>
        <span>
          <i className="selected-key" /> Selected
        </span>
        <span>
          <i className="saved-key" /> Shortlisted
        </span>
      </div>
      <div className="map-footnote">
        <Move size={13} />
        <span>Drag to explore · pinch or scroll to zoom</span>
        <span className="alignment-note">Site alignment pending</span>
      </div>
    </div>
  );
}
