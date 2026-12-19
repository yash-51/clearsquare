import { sahyadriInternalRoadKey } from '../sahyadri-approach';
import { useId, useMemo, useRef } from 'react';
import { createPlanArtwork, createRoadsideArtwork, roadsideTreeMarkers } from '../plan-artwork';
import { layoutRoadLabels, layoutRoadMarkings } from '../layout-linework';
import { createAmenityAssets } from '../amenity-assets';
import { createSitePresentation, matchesCrystalCity } from '../site-presentation';
import { shreeGaneshArtworkGuide, shreeGaneshRoadLabelDirections } from '../shree-ganesh-artwork';
import {
  grassArtwork,
  grassColor,
  grassEdge,
  grassHatchPath,
  grassTexturePath,
  landscapingLabel,
} from '../grass-artwork';
import { placedAssetArtwork } from '../placed-asset-artwork';
import type { LayoutDecoration } from '../layout-decoration';
import { planPalette as palette, type PlotStatusColors } from '../palette';
import { shivShrustiOuterRoad, shivShrustiPlotArea } from '../shivshrusti-approach';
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
  const dragging = useRef<{
    id: string;
    x: number;
    y: number;
    originX: number;
    originY: number;
  } | null>(null);
  const dragged = useRef(false);
  const grassPattern = useId();
  const grassTile = scene.labelSize * 12;
  const drawing = assetSelection?.drawing;
  const reverseRoadLabels = shreeGaneshRoadLabelDirections(data, decoration?.roadLabels);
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
  const treeEdits = decoration?.roadsideTreeEdits;
  const vergePlanting = useMemo(
    () =>
      treeEdits
        ? createRoadsideArtwork(artwork.roadside, scene.toSvg, 0, treeEdits)
        : artwork.vergePlanting,
    [artwork, scene.toSvg, treeEdits],
  );
  const editorItems =
    assetSelection?.trees && landscaping
      ? [...assetSelection.items, ...roadsideTreeMarkers(artwork.roadside, decoration)]
      : assetSelection?.items;
  const lanes = useMemo(
    () => layoutRoadMarkings(artwork.lanes, decoration, scene.toSvg),
    [artwork.lanes, decoration, scene.toSvg],
  );
  const facilities = useMemo(() => createAmenityAssets(data, scene.toSvg), [data, scene]);
  const grass = useMemo(
    () =>
      decoration?.grassAreas?.length ? grassArtwork(decoration.grassAreas, scene.toSvg) : null,
    [decoration, scene],
  );
  const placed = useMemo(
    () =>
      decoration?.placed.length
        ? placedAssetArtwork(
            decoration.placed,
            scene.toSvg,
            scene.metresPerUnit,
            data.coordinates.yAxis,
          )
        : null,
    [decoration, scene, data.coordinates.yAxis],
  );
  return (
    <div className={styles.fallback}>
      <svg
        viewBox={scene.svgViewBox}
        aria-label="2D layout fallback"
        style={drawing ? { cursor: 'crosshair' } : undefined}
        onClick={
          drawing
            ? (event) => {
                const matrix = event.currentTarget.getScreenCTM();
                if (!matrix) return;
                const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
                  matrix.inverse(),
                );
                drawing.onPoint([point.x, data.coordinates.yAxis === 'up' ? -point.y : point.y]);
              }
            : undefined
        }
      >
        {landscaping && grass && (
          <defs>
            <pattern
              id={grassPattern}
              patternUnits="userSpaceOnUse"
              width={grassTile}
              height={grassTile}
            >
              <image href={grassTexturePath} width={grassTile} height={grassTile} opacity={0.39} />
            </pattern>
            <pattern
              id={`${grassPattern}-hatch`}
              patternUnits="userSpaceOnUse"
              width={scene.labelSize * 1.4}
              height={scene.labelSize * 1.4}
            >
              <image
                href={grassHatchPath}
                width={scene.labelSize * 1.4}
                height={scene.labelSize * 1.4}
              />
            </pattern>
          </defs>
        )}
        {landscaping &&
          grass?.surfaces.features.map((part) => (
            <g key={part.id} pointerEvents="none">
              <polygon
                points={part.geometry.coordinates[0].map((point) => point.join(',')).join(' ')}
                fill={grassColor}
                stroke={grassEdge}
              />
              <polygon
                points={part.geometry.coordinates[0].map((point) => point.join(',')).join(' ')}
                fill={`url(#${grassPattern}-hatch)`}
              />
            </g>
          ))}
        {scene.displayFeatures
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
          const area = shivShrustiOuterRoad(data) ? shivShrustiPlotArea(p) : null;
          return (
            <g
              key={p.id}
              role="button"
              tabIndex={0}
              aria-label={area ? `Plot ${p.label}, ${area}` : `Plot ${p.label}`}
              aria-pressed={selected === p.id}
              onClick={drawing || assetSelection?.trees ? undefined : () => onSelect(p.id)}
              onKeyDown={(e) => {
                if (!drawing && !assetSelection?.trees && (e.key === 'Enter' || e.key === ' ')) {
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
                y={label.svg[1] - (area ? scene.labelSize * 0.45 : 0)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={scene.labelSize}
                fill="#272b29"
                fontWeight={600}
              >
                {saved.includes(p.id) ? '★ ' : ''}
                {p.label}
                {area && (
                  <tspan x={label.svg[0]} dy={scene.labelSize * 1.05} fontSize={scene.labelSize * 0.76}>
                    {area}
                  </tspan>
                )}
              </text>
            </g>
          );
        })}
        <g pointerEvents="none">
          {landscaping && grass?.label && (
            <text
              x={grass.label[0]}
              y={grass.label[1]}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={scene.labelSize * 0.82}
              fontWeight={650}
              fill="#1d3a22"
              stroke="#dee9cf"
              strokeWidth={scene.labelSize * 0.15}
              paintOrder="stroke"
            >
              {landscapingLabel}
            </text>
          )}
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
              stroke={f.properties?.manual ? '#fff5da' : palette.roadMarking}
              strokeWidth={f.properties?.manual ? 1.7 : 2}
              strokeDasharray={f.properties?.manual ? '5 5' : '12 16'}
              vectorEffect={f.properties?.manual ? 'non-scaling-stroke' : undefined}
              opacity={f.properties?.manual ? 0.96 : 0.6}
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
          {landscaping &&
            decoration?.automaticTrees !== false &&
            vergePlanting.trees.features.map((f, i) => (
              <polygon
                key={`roadside-${i}`}
                points={f.geometry.coordinates[0].map((p) => p.join(',')).join(' ')}
                fill={String(f.properties?.color)}
                opacity={Number(f.properties?.opacity)}
              />
            ))}
          {landscaping &&
            placed &&
            [
              ...placed.ground.features,
              ...placed.volumes.features,
              ...placed.planting.trees.features,
            ].map((part, index) => (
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
          {layoutRoadLabels(artwork.labels, decoration, scene.toSvg).map((label) => {
            const editLabel = label.manual && assetSelection?.onRoadLabelSelect;
            const selectedLabel = editLabel && assetSelection.selectedId === label.id;
            const [a, b] = label.ends;
            let angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
            if (angle > 90) angle -= 180;
            if (angle < -90) angle += 180;
            if (
              label.approachWidth ||
              label.id === sahyadriInternalRoadKey ||
              reverseRoadLabels?.has(label.id)
            )
              angle += 180;
            const position = facilities.headers[label.id] ?? label.position;
            const manualScale = label.approachWidth ? 1.15 : reverseRoadLabels ? 1.4 : 1.2;
            return (
              <text
                key={label.id}
                x={position[0]}
                y={position[1]}
                transform={`rotate(${label.kind === 'road' ? angle : 0} ${position[0]} ${position[1]})`}
                role={editLabel || (label.kind === 'amenity' && onAmenities) ? 'button' : undefined}
                tabIndex={editLabel || (label.kind === 'amenity' && onAmenities) ? 0 : undefined}
                aria-label={
                  editLabel
                    ? `Select road label ${label.text}`
                    : label.kind === 'amenity'
                      ? 'View amenities and completion status'
                      : undefined
                }
                aria-pressed={editLabel ? Boolean(selectedLabel) : undefined}
                pointerEvents={
                  editLabel || (label.kind === 'amenity' && onAmenities) ? 'all' : 'none'
                }
                onClick={
                  editLabel
                    ? () => editLabel(label.id)
                    : label.kind === 'amenity'
                      ? onAmenities
                      : undefined
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    if (editLabel) editLabel(label.id);
                    if (label.kind === 'amenity') onAmenities?.();
                  }
                }}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={
                  label.manual
                    ? Math.min(
                        scene.labelSize * manualScale,
                        Math.hypot(b[0] - a[0], b[1] - a[1]) / (label.text.length * 0.75),
                      )
                    : scene.labelSize * (label.larger ? 1.2 : 1.1)
                }
                fontWeight={600}
                fill={selectedLabel ? '#ffdc7d' : '#fff9e6'}
                stroke={palette.road}
                strokeWidth={3}
                paintOrder="stroke"
              >
                {label.kind === 'road' ? label.text : 'Amenities ↗'}
              </text>
            );
          })}
        </g>
        {drawing || assetSelection?.highlights?.length ? (
          <g>
            <polyline
              points={(drawing?.outline ?? drawing?.points ?? [])
                .map((point) => scene.toSvg(point).join(','))
                .join(' ')}
              fill="none"
              stroke="#f9d679"
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
            {(drawing ? drawing.trees : assetSelection?.highlights)?.map((point, index) => {
              const [x, y] = scene.toSvg(point);
              return (
                <circle
                  key={index}
                  cx={x}
                  cy={y}
                  r={scene.labelSize / 3}
                  fill="#a4d793"
                  pointerEvents="none"
                />
              );
            })}
            {drawing?.points.map((point, index) => {
              const [x, y] = scene.toSvg(point);
              if (!drawing.onMovePoint) {
                return (
                  <circle
                    key={index}
                    cx={x}
                    cy={y}
                    r={scene.labelSize / 3}
                    fill="#f9d679"
                    pointerEvents="none"
                  />
                );
              }
              return (
                <circle
                  key={index}
                  cx={x}
                  cy={y}
                  r={scene.labelSize * 0.7}
                  fill="#f9d679"
                  stroke="#222825"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  style={{ cursor: 'grab', touchAction: 'none' }}
                  aria-label={drawing.handles?.[index]}
                  onClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => {
                    if (event.isPrimary && event.button === 0)
                      event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                    const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
                    if (!matrix) return;
                    const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(
                      matrix.inverse(),
                    );
                    drawing.onMovePoint?.(index, [
                      position.x,
                      data.coordinates.yAxis === 'up' ? -position.y : position.y,
                    ]);
                  }}
                />
              );
            })}
          </g>
        ) : null}
        {assetSelection &&
          !drawing &&
          editorItems?.map((asset) => {
            const [x, y] = scene.toSvg(asset.point);
            const radius = scene.labelSize * 0.9;
            const selected =
              assetSelection.selectedId === asset.id ||
              assetSelection.selectedTreeIds?.includes(asset.id) === true;
            const canMove = asset.draggable && assetSelection.onMoveEnd;
            return (
              <circle
                key={asset.id}
                cx={x}
                cy={y}
                r={radius}
                fill={selected ? '#d6b87988' : asset.tree ? 'transparent' : '#27332d'}
                stroke={asset.tree && !selected ? '#e5ffe283' : '#edf2ef'}
                strokeWidth={radius * 0.16}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={asset.label}
                style={{ cursor: canMove ? 'grab' : 'pointer', touchAction: 'none' }}
                onClick={() => {
                  if (!dragged.current) assetSelection.onSelect(asset.id);
                  dragged.current = false;
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    assetSelection.onSelect(asset.id);
                  }
                }}
                onPointerDown={(event) => {
                  dragged.current = false;
                  const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
                  if (!canMove || !matrix || event.button !== 0 || !event.isPrimary) return;
                  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
                    matrix.inverse(),
                  );
                  dragging.current = {
                    id: asset.id,
                    x: x - point.x,
                    y: y - point.y,
                    originX: event.clientX,
                    originY: event.clientY,
                  };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  const drag = dragging.current;
                  const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
                  if (
                    drag?.id !== asset.id ||
                    !matrix ||
                    !event.currentTarget.hasPointerCapture(event.pointerId)
                  )
                    return;
                  if (Math.hypot(event.clientX - drag.originX, event.clientY - drag.originY) < 3)
                    return;
                  dragged.current = true;
                  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
                    matrix.inverse(),
                  );
                  const svgY = point.y + drag.y;
                  assetSelection.onMove?.(asset.id, [
                    point.x + drag.x,
                    data.coordinates.yAxis === 'up' ? -svgY : svgY,
                  ]);
                }}
                onPointerUp={(event) => {
                  const drag = dragging.current;
                  const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
                  if (
                    drag?.id !== asset.id ||
                    !matrix ||
                    !event.currentTarget.hasPointerCapture(event.pointerId)
                  )
                    return;
                  if (Math.hypot(event.clientX - drag.originX, event.clientY - drag.originY) < 3)
                    return;
                  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
                    matrix.inverse(),
                  );
                  const svgY = point.y + drag.y;
                  assetSelection.onMoveEnd?.(asset.id, [
                    point.x + drag.x,
                    data.coordinates.yAxis === 'up' ? -svgY : svgY,
                  ]);
                }}
                onLostPointerCapture={() => {
                  dragging.current = null;
                }}
              />
            );
          })}
      </svg>
      <span className={styles.fallbackNote}>2D mode · interactive perspective unavailable</span>
    </div>
  );
}
