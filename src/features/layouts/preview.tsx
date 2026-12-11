'use client';
import { useMemo, useRef, useState } from 'react';
import { polygonArea, polygonCentroid } from '@/lib/geometry';
import type { PlotGeometry } from '@/lib/supabase/database.types';
import { PlotDimensionsForm } from './dimensions-form';
import type { PreparedLayout } from './validation';
import styles from '@/features/dashboard/workspace.module.css';
export function LayoutPreview({
  layout,
  plots,
  canManage = false,
}: {
  layout: PreparedLayout;
  plots: PlotGeometry[];
  canManage?: boolean;
}) {
  const xy = (p: [number, number]): [number, number] => [
    p[0],
    layout.y_axis === 'up' ? -p[1] : p[1],
  ];
  const bounds = useMemo(() => {
    const points = [...layout.plots, ...layout.features].flatMap((p) => p.ring.map(xy));
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const minX = Math.min(...xs),
      minY = Math.min(...ys),
      w = Math.max(...xs) - minX,
      h = Math.max(...ys) - minY;
    return { x: minX + w / 2, y: minY + h / 2, w: Math.max(w, 1) * 1.12, h: Math.max(h, 1) * 1.12 };
  }, [layout]);
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [zoom, setZoom] = useState(1);
  const selectedPlotDetails = useRef<HTMLElement>(null);
  const current = plots.find((p) => p.plot_id === selected);
  const drawingArea =
    current && layout.unit !== 'pdf_points' ? polygonArea(current.local_geometry) : null;
  const centers = useMemo(
    () => new Map(plots.map((p) => [p.plot_id, polygonCentroid(p.local_geometry)])),
    [plots],
  );
  const center = current && zoom > 1 ? xy(centers.get(current.plot_id)!) : [bounds.x, bounds.y];
  const points = (ring: [number, number][]) => ring.map((p) => xy(p).join(',')).join(' ');
  const shown = plots.filter(
    (p) =>
      p.label.toLowerCase().includes(search.trim().toLowerCase()) ||
      p.aliases.some((a) => a.toLowerCase() === search.trim().toLowerCase()),
  );
  return (
    <div className={styles.form}>
      <div className={styles.layoutControls}>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setZoom((v) => Math.min(8, v * 1.5))}
        >
          Zoom in
        </button>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setZoom((v) => Math.max(1, v / 1.5))}
        >
          Zoom out
        </button>
        <button
          type="button"
          className={styles.textButton}
          onClick={() => {
            setZoom(1);
            setSelected(null);
          }}
        >
          Fit entire plan
        </button>
      </div>
      <svg
        className={styles.layoutPreview}
        viewBox={`${center[0] - bounds.w / zoom / 2} ${center[1] - bounds.h / zoom / 2} ${bounds.w / zoom} ${bounds.h / zoom}`}
        aria-label="Prepared local plan preview"
      >
        {layout.features.map((f) => (
          <polygon
            key={f.key}
            points={points(f.ring)}
            className={
              f.kind === 'road'
                ? styles.layoutRoad
                : f.kind === 'boundary'
                  ? styles.layoutBoundary
                  : styles.layoutAmenity
            }
          />
        ))}
        {plots.map((p) => (
          <g key={p.plot_id}>
            <polygon
              role="button"
              tabIndex={0}
              aria-label={`Plot ${p.label}`}
              aria-pressed={selected === p.plot_id}
              points={points(p.local_geometry)}
              className={selected === p.plot_id ? styles.layoutSelected : styles.layoutParcel}
              onClick={() => setSelected(p.plot_id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelected(p.plot_id);
                }
              }}
            />
            <text
              x={xy(centers.get(p.plot_id)!)[0]}
              y={xy(centers.get(p.plot_id)!)[1]}
              fontSize={Math.max(bounds.w, bounds.h) / 90}
              textAnchor="middle"
              dominantBaseline="central"
              pointerEvents="none"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <p className={styles.help}>
        Local plan preview · geographic alignment pending.{' '}
        {canManage && 'Select a plot on the plan or in the schedule to edit its dimensions.'}
      </p>
      {current && (
        <section className={styles.notice} ref={selectedPlotDetails} tabIndex={-1}>
          <strong>Plot {current.label}</strong>
          <p>
            {current.source_area === null
              ? 'Printed area not supplied'
              : 'Printed area: ' + current.source_area}{' '}
            {current.source_area !== null ? current.area_unit.replace('_', ' ') : ''} ·{' '}
            {current.kind === 'group' ? 'Combined parcel' : 'Individual parcel'}
          </p>
          {drawingArea !== null && (
            <p>
              Area measured in the drawing:{' '}
              {drawingArea.toLocaleString(undefined, { maximumFractionDigits: 2 })}{' '}
              {layout.unit === 'metres' ? 'm²' : 'ft²'}
            </p>
          )}
          {canManage ? (
            <PlotDimensionsForm key={current.plot_id} plot={current} />
          ) : (
            <p>{current.source_dimensions || 'Dimensions unavailable'}</p>
          )}
          <p>{current.note}</p>
          <p className={styles.help}>Stable plot ID: {current.plot_id}</p>
        </section>
      )}
      <label className={styles.field}>
        Find a plot
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Plot label or alias"
        />
      </label>
      <div className={styles.scheduleScroll}>
        <table className={styles.schedule}>
          <caption>
            {shown.length} {shown.length === 1 ? 'plot' : 'plots'} in this revision
          </caption>
          <thead>
            <tr>
              <th>Plot</th>
              <th>Source area</th>
              <th>Dimensions</th>
              <th>Kind / note</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.plot_id}>
                <td>
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={() => {
                      setSelected(p.plot_id);
                      setZoom(2);
                      requestAnimationFrame(() => selectedPlotDetails.current?.focus());
                    }}
                  >
                    {p.label}
                  </button>
                </td>
                <td>
                  {p.source_area ?? 'Not supplied'}{' '}
                  {p.source_area !== null ? p.area_unit.replace('_', ' ') : ''}
                </td>
                <td>{p.source_dimensions || '—'}</td>
                <td>
                  {p.kind === 'group' ? 'Combined parcel' : 'Plot'}
                  {p.note && ` · ${p.note}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
