import { polygonArea, type Point } from '@/lib/geometry';
import type { EdgeMeasurement } from '@/features/layouts/validation';
import styles from '../viewer.module.css';

export function PlotOutline({
  ring,
  label,
  yAxis,
  edgeMeasurements = [],
}: {
  ring: Point[];
  label: string;
  yAxis: 'up' | 'down';
  edgeMeasurements?: EdgeMeasurement[];
}) {
  if (ring.length < 3 || polygonArea(ring) <= 0) return null;

  const xs = ring.map(([x]) => x);
  const ys = ring.map(([, y]) => y);
  const left = Math.min(...xs);
  const bottom = Math.min(...ys);
  const top = Math.max(...ys);
  const width = Math.max(...xs) - left;
  const height = top - bottom;
  const hasLabels = edgeMeasurements.length > 0;
  const scale = Math.min((hasLabels ? 126 : 208) / width, (hasLabels ? 75 : 96) / height);
  const offsetX = (240 - width * scale) / 2;
  const offsetY = (128 - height * scale) / 2;
  const points = ring.map(([x, y]): Point => [
    offsetX + (x - left) * scale,
    offsetY + (yAxis === 'up' ? top - y : y - bottom) * scale,
  ]);

  const signedArea = points.slice(1).reduce((area, [x, y], i) => {
    const [px, py] = points[i];
    return area + px * y - x * py;
  }, 0);
  const outward = Math.sign(signedArea);

  return (
    <svg
      viewBox="0 0 240 128"
      className={styles.plotOutline}
      role="img"
      aria-label={`Outline of plot ${label}${hasLabels ? '. Edge measurements: ' + edgeMeasurements.map(({ measure }) => measure).join(', ') : ''}`}
    >
      <polygon
        points={points.map((point) => point.join(',')).join(' ')}
        vectorEffect="non-scaling-stroke"
      />
      {edgeMeasurements.map(({ from, to, measure }) => {
        const a = points[from];
        const b = points[to];
        if (!a || !b) return null;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const length = Math.hypot(dx, dy);
        if (!length) return null;
        const normalX = (outward * dy) / length;
        const normalY = (-outward * dx) / length;
        const x = (a[0] + b[0]) / 2;
        const y = (a[1] + b[1]) / 2;
        const textX = x + normalX * 13;
        const textY = y + normalY * 13;
        return (
          <text
            key={from}
            x={textX}
            y={textY}
            dominantBaseline="central"
            textAnchor={normalX > 0.5 ? 'start' : normalX < -0.5 ? 'end' : 'middle'}
            fill="#f4f3ef"
            fontSize={13}
            fontWeight={600}
          >
            {measure}
          </text>
        );
      })}
    </svg>
  );
}
