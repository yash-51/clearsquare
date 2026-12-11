'use client';
import { useRef, useState } from 'react';
import type { PreparedLayout } from '@/features/layouts/validation';
import { polygonCentroid } from '@/lib/geometry';
import { layoutExtent } from './layout-extent';
import type { PlanReference } from './model';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './alignment.module.css';

export function PlanCornerPicker({
  layout,
  value,
  onChange,
  disabled,
  markers = [],
}: {
  layout: PreparedLayout;
  value: PlanReference | null;
  onChange: (value: PlanReference) => void;
  disabled: boolean;
  markers?: { label: string; reference: PlanReference }[];
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [hint, setHint] = useState('');
  const items = [
    ...layout.plots.map((f) => ({ ...f, collection: 'plots' as const })),
    ...layout.features.map((f) => ({ ...f, collection: 'features' as const })),
  ];
  const extent = layoutExtent(layout);
  const point = ([x, y]: [number, number]) => [x, layout.y_axis === 'up' ? -y : y];
  const y = layout.y_axis === 'up' ? -extent.minY - extent.height : extent.minY;
  const pad = extent.longest * 0.04;
  const size = extent.longest / 55;
  const feature = value ? layout[value.collection].find((f) => f.key === value.key) : null;
  return (
    <>
      <svg
        ref={svg}
        className={styles.plan}
        viewBox={`${extent.minX - pad} ${y - pad} ${extent.width + 2 * pad} ${extent.height + 2 * pad}`}
        role="img"
        aria-label="Source plan corner picker; use the feature and corner fields for keyboard selection"
        onClick={(event) => {
          if (disabled) return;
          const matrix = svg.current?.getScreenCTM();
          if (!matrix) return;
          const candidates = items.flatMap((f) =>
            f.ring.slice(0, -1).map((p, vertex) => {
              const [x, y] = point(p);
              const client = new DOMPoint(x, y).matrixTransform(matrix);
              return {
                reference: { collection: f.collection, key: f.key, vertex },
                distance: Math.hypot(client.x - event.clientX, client.y - event.clientY),
              };
            }),
          );
          candidates.sort((a, b) => a.distance - b.distance);
          if (candidates[0]?.distance <= 28) {
            onChange(candidates[0].reference);
            setHint('Corner selected.');
          } else setHint('Tap closer to a corner, or use the fields below.');
        }}
      >
        {items.map((f) => (
          <polygon
            key={`${f.collection}:${f.key}`}
            points={f.ring.map((p) => point(p).join(',')).join(' ')}
            className={f.collection === 'plots' ? styles.parcel : styles.feature}
          >
            <title>{f.label}</title>
          </polygon>
        ))}
        {layout.plots.slice(0, 100).map((f) => {
          const [x, y] = point(polygonCentroid(f.ring));
          return (
            <text
              key={f.key}
              x={x}
              y={y}
              fontSize={size * 0.65}
              textAnchor="middle"
              dominantBaseline="central"
              className={styles.parcelLabel}
            >
              {f.label}
            </text>
          );
        })}
        {markers.map((m) => {
          const f = layout[m.reference.collection].find((f) => f.key === m.reference.key);
          const p = f?.ring[m.reference.vertex];
          if (!p) return null;
          const [x, y] = point(p);
          return (
            <g key={m.label}>
              <circle cx={x} cy={y} r={size} className={styles.marker} />
              <text
                x={x}
                y={y}
                fontSize={size}
                textAnchor="middle"
                dominantBaseline="central"
                className={styles.markerLabel}
              >
                {m.label}
              </text>
            </g>
          );
        })}
      </svg>
      <fieldset disabled={disabled} className={styles.pointFields}>
        <legend>Selected source corner</legend>
        <label className={workspace.field}>
          Parcel or feature
          <select
            value={value ? `${value.collection}:${value.key}` : ''}
            onChange={(e) => {
              const f = items.find((f) => `${f.collection}:${f.key}` === e.target.value);
              if (f) onChange({ collection: f.collection, key: f.key, vertex: 0 });
            }}
          >
            <option value="">Choose a feature</option>
            {items.map((f) => (
              <option key={`${f.collection}:${f.key}`} value={`${f.collection}:${f.key}`}>
                {f.label} · {f.kind}
              </option>
            ))}
          </select>
        </label>
        <label className={workspace.field}>
          Corner
          <select
            value={value?.vertex ?? ''}
            disabled={!feature || disabled}
            onChange={(e) => value && onChange({ ...value, vertex: Number(e.target.value) })}
          >
            {!feature && <option value="">Choose a feature first</option>}
            {feature?.ring.slice(0, -1).map((_, i) => (
              <option key={i} value={i}>
                Corner {i + 1}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      {hint && (
        <p className={workspace.help} role="status">
          {hint}
        </p>
      )}
    </>
  );
}
