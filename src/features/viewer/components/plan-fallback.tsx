import { useMemo, useRef } from 'react';
import { createPlanArtwork } from '../plan-artwork';
import { layoutRoadMarkings } from '../layout-linework';
import { createAmenityAssets } from '../amenity-assets';
import { createSitePresentation, matchesCrystalCity } from '../site-presentation';
import { shreeGaneshArtworkGuide } from '../shree-ganesh-artwork';
import { placedAssetArtwork } from '../placed-asset-artwork';
import { layoutAssetCatalog, type LayoutDecoration } from '../layout-decoration';
import { planPalette as palette, type PlotStatusColors } from '../palette';
import type { ViewerData } from '../model';
import type { createPlanScene } from '../scene';
import styles from '../viewer.module.css';
import type { ViewerMapProps } from './viewer-map';

export function PlanFallback({
  data,
  decoration,
  assetSelection,
  scene,
  selected,
  saved,
  matches,
  landscaping,
  showStatus,
  statusColors,
  onSelect,
  onAmenities,
}: {
  data: ViewerData;
  decoration?: LayoutDecoration;
  assetSelection?: ViewerMapProps['assetSelection'];
  scene: ReturnType<typeof createPlanScene>;
  selected: string | null;
  saved: string[];
  matches: string[] | null;
  landscaping: boolean;
  showStatus: boolean;
  statusColors: PlotStatusColors;
  onSelect: (id: string) => void;
  onAmenities?: () => void;
}) {
  const dragging = useRef<{ id: string; x: number; y: number } | null>(null);
  const drawing = assetSelection?.drawing;
  const artwork = useMemo(
    () =>
      createPlanArtwork(
        data.features,
        scene.toSvg,
        0,
        matchesCrystalCity(data) ? undefined : data.plots.map(({ ring }) => ring),
        shreeGaneshArtworkGuide(data),
      ),
    [data, scene],
  );
  const site = useMemo(() => createSitePresentation(data, scene.toSvg), [data, scene]);
  const lanes = useMemo(
    () => layoutRoadMarkings(artwork.lanes, decoration, scene.toSvg),
    [artwork.lanes, decoration, scene.toSvg],
  );
  const facilities = useMemo(() => createAmenityAssets(data, scene.toSvg), [data, scene]);
  const placed = useMemo(
    () => decoration?.placed.length
      ? placedAssetArtwork(decoration.placed, scene.toSvg, scene.metresPerUnit, data.coordinates.yAxis)
      : null,
    [decoration, scene, data.coordinates.yAxis],
  );
  return (
    <div className={styles.fallback}>
      <svg
        viewBox={scene.svgViewBox}
        aria-label="2D layout fallback"
        style={drawing ? { cursor: 'crosshair' } : undefined}
        onClick={drawing ? (event) => {
          const matrix = event.currentTarget.getScreenCTM();
          if (!matrix) return;
          const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
          drawing.onPoint([point.x, data.coordinates.yAxis === 'up' ? -point.y : point.y]);
        } : undefined}

      >
        {data.features
          .filter((f) => f.kind !== 'boundary')
          .map((f) => (
            <polygon
              key={f.key}
              points={f.ring.map((p) => scene.toSvg(p).join(',')).join(' ')}
              fill={f.kind === 'road' ? palette.road : palette.amenity}
            />
          ))}
        {data.plots.map((p) => {
          const label = scene.labels.find((l) => l.id === p.id)!;
          return (
            <g
              key={p.id}
              role="button"
              tabIndex={0}
              aria-label={`Plot ${p.label}`}
              aria-pressed={selected === p.id}
              onClick={drawing ? undefined : () => onSelect(p.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(p.id);
                }
              }}
            >
              <polygon
                points={p.ring.map((v) => scene.toSvg(v).join(',')).join(' ')}
                fill={showStatus ? statusColors[p.status] : palette.plot}
                stroke={p.id === selected ? palette.selectedEdge : palette.plotEdge}
                strokeWidth={p.id === selected ? 4 : 1.5}
                opacity={p.id !== selected && matches && !matches.includes(p.id) ? 0.25 : 1}
              />
              <text
                x={label.svg[0]}
                y={label.svg[1]}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={scene.labelSize}
                fill="#272b29"
                fontWeight={600}
              >
                {saved.includes(p.id) ? '★ ' : ''}
                {p.label}
              </text>
            </g>
          );
        })}
        <g pointerEvents="none">
          {landscaping &&
            site.trees.features.map((f, i) => (
              <polygon
                key={`perimeter-${i}`}
                points={f.geometry.coordinates[0].map((p) => p.join(',')).join(' ')}
                fill={String(f.properties?.color)}
              />
            ))}
          {site.outline.features.map((f, i) => (
            <polyline
              key={`outline-${i}`}
              points={f.geometry.coordinates.map((p) => p.join(',')).join(' ')}
              fill="none"
              stroke="#ffe15c"
              strokeWidth={scene.labelSize * 0.16}
              strokeDasharray={`${scene.labelSize * 0.8} ${scene.labelSize * 0.5}`}
            />
          ))}
          {lanes.features.map((f, i) => (
            <polyline
              key={i}
              points={f.geometry.coordinates.map((p) => p.join(',')).join(' ')}
              fill="none"
              stroke={palette.roadMarking}
              strokeWidth={2}
              strokeDasharray="12 16"
              opacity={0.6}
            />
          ))}
          {landscaping &&
            !facilities.assets.length &&
            artwork.gardens.features.map((f, i) => (
              <polygon
                key={`garden-${i}`}
                points={f.geometry.coordinates[0].map((p) => p.join(',')).join(' ')}
                fill={String(f.properties?.color)}
              />
            ))}
          {landscaping && decoration?.automaticTrees !== false &&
            artwork.vergePlanting.trees.features.map((f, i) => (
              <polygon
                key={`roadside-${i}`}
                points={f.geometry.coordinates[0].map((p) => p.join(',')).join(' ')}
                fill={String(f.properties?.color)}
                opacity={Number(f.properties?.opacity)}
              />
            ))}
          {landscaping && placed &&
            [...placed.ground.features, ...placed.volumes.features, ...placed.planting.trees.features]
              .map((part, index) => (
                <polygon
                  key={`asset-${index}`}
                  points={part.geometry.coordinates[0].map((p) => p.join(',')).join(' ')}
                  fill={String(part.properties?.color)}
                  opacity={Number(part.properties?.opacity ?? 1)}
                  pointerEvents="none"
                />
              ))}
          {landscaping &&
            !facilities.assets.length &&
            artwork.trees.features.map((f, i) => (
              <polygon
                key={i}
                points={f.geometry.coordinates[0].map((p) => p.join(',')).join(' ')}
                fill={String(f.properties?.color)}
                opacity={Number(f.properties?.opacity)}
              />
            ))}
          {landscaping &&
            facilities.shapes.features.map((feature, index) => (
              <polygon
                key={`facility-${index}`}
                points={feature.geometry.coordinates[0].map((point) => point.join(',')).join(' ')}
                fill={String(feature.properties?.color)}
              />
            ))}
          {artwork.labels.map((label) => {
            const [a, b] = label.ends;
            let angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
            if (angle > 90) angle -= 180;
            if (angle < -90) angle += 180;
            const position = facilities.headers[label.id] ?? label.position;
            return (
              <text
                key={label.id}
                x={position[0]}
                y={position[1]}
                transform={`rotate(${label.kind === 'road' ? angle : 0} ${position[0]} ${position[1]})`}
                role={label.kind === 'amenity' && onAmenities ? 'button' : undefined}
                tabIndex={label.kind === 'amenity' && onAmenities ? 0 : undefined}
                aria-label={
                  label.kind === 'amenity' ? 'View amenities and completion status' : undefined
                }
                pointerEvents={label.kind === 'amenity' && onAmenities ? 'all' : 'none'}
                onClick={label.kind === 'amenity' ? onAmenities : undefined}
                onKeyDown={(event) => {
                  if (label.kind === 'amenity' && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    onAmenities?.();
                  }
                }}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={scene.labelSize * (label.larger ? 1.2 : 1.1)}
                fontWeight={600}
                fill="#fff9e6"
                stroke={palette.road}
                strokeWidth={3}
                paintOrder="stroke"
              >
                {label.kind === 'road' ? label.text : 'Amenities ↗'}
              </text>
            );
          })}
        </g>
        {drawing && (
          <g pointerEvents="none">
            <polyline points={drawing.points.map((point) => scene.toSvg(point).join(',')).join(' ')}
              fill="none" stroke="#f9d679" strokeWidth={3} vectorEffect="non-scaling-stroke" />
            {drawing.points.map((point, index) => {
              const [x, y] = scene.toSvg(point);
              return <circle key={index} cx={x} cy={y} r={scene.labelSize / 3} fill="#f9d679" />;
            })}
          </g>
        )}
        {assetSelection && !drawing && decoration?.placed.map((asset, index) => {
          const [x, y] = scene.toSvg([asset.x, asset.y]);
          const radius = scene.labelSize * 0.9;
          const selected = assetSelection.selectedId === asset.id;
          return (
            <circle
              key={asset.id}
              cx={x}
              cy={y}
              r={radius}
              fill={selected ? '#d6b879' : '#27332d'}
              stroke="#edf2ef"
              strokeWidth={radius * 0.16}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`Select ${layoutAssetCatalog[asset.kind].toLowerCase()} ${index + 1}`}
              style={{ cursor: assetSelection.onMove ? 'grab' : 'pointer', touchAction: 'none' }}
              onClick={() => assetSelection.onSelect(asset.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  assetSelection.onSelect(asset.id);
                }
              }}
              onPointerDown={(event) => {
                const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
                if (!assetSelection.onMove || !matrix || event.button !== 0 || !event.isPrimary) return;
                const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
                dragging.current = { id: asset.id, x: x - point.x, y: y - point.y };
                event.currentTarget.setPointerCapture(event.pointerId);
                assetSelection.onSelect(asset.id);
              }}
              onPointerMove={(event) => {
                const drag = dragging.current;
                const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
                if (drag?.id !== asset.id || !matrix || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
                const svgY = point.y + drag.y;
                assetSelection.onMove?.(asset.id, [
                  point.x + drag.x,
                  data.coordinates.yAxis === 'up' ? -svgY : svgY,
                ]);
              }}
              onLostPointerCapture={() => { dragging.current = null; }}
            />
          );
        })}
      </svg>
      <span className={styles.fallbackNote}>2D mode · interactive perspective unavailable</span>
    </div>
  );
}
