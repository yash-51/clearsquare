import { useMemo } from 'react';
import { createPlanArtwork } from '../plan-artwork';
import { createAmenityAssets } from '../amenity-assets';
import { createSitePresentation } from '../site-presentation';
import { planPalette as palette, type PlotStatusColors } from '../palette';
import type { ViewerData } from '../model';
import type { createPlanScene } from '../scene';
import styles from '../viewer.module.css';

export function PlanFallback({
  data,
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
  const artwork = useMemo(
    () => createPlanArtwork(data.features, scene.toSvg),
    [data.features, scene],
  );
  const site = useMemo(() => createSitePresentation(data, scene.toSvg), [data, scene]);
  const facilities = useMemo(() => createAmenityAssets(data, scene.toSvg), [data, scene]);
  return (
    <div className={styles.fallback}>
      <svg viewBox={scene.svgViewBox} aria-label="2D layout fallback">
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
              onClick={() => onSelect(p.id)}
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
          {artwork.lanes.features.map((f, i) => (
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
                fontSize={scene.labelSize * 1.1}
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
      </svg>
      <span className={styles.fallbackNote}>2D mode · interactive perspective unavailable</span>
    </div>
  );
}
