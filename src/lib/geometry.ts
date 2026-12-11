export type Point = [number, number];

/** Planar polygon area in the squared units of the input coordinates. */
export function polygonArea(ring: Point[]): number {
  if (ring.length < 3) return 0;
  const [x, y] = ring[0];
  let twiceArea = 0;
  for (let i = 1; i < ring.length - 1; i++) {
    const a = ring[i];
    const b = ring[i + 1];
    twiceArea += (a[0] - x) * (b[1] - y) - (a[1] - y) * (b[0] - x);
  }
  return Math.abs(twiceArea) / 2;
}

/** Area centroid is unchanged when extra nodes subdivide an existing edge. */
export function polygonCentroid(ring: Point[]): Point {
  const points =
    ring.length > 1 && ring[0][0] === ring.at(-1)?.[0] && ring[0][1] === ring.at(-1)?.[1]
      ? ring.slice(0, -1)
      : ring;
  if (!points.length) return [0, 0];
  let twiceArea = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const cross = a[0] * b[1] - b[0] * a[1];
    twiceArea += cross;
    x += (a[0] + b[0]) * cross;
    y += (a[1] + b[1]) * cross;
  }
  if (Math.abs(twiceArea) > 1e-12) return [x / (3 * twiceArea), y / (3 * twiceArea)];
  // Invalid/degenerate draft rings still need a finite inspection focus.
  return points.reduce<Point>(
    (sum, p) => [sum[0] + p[0] / points.length, sum[1] + p[1] / points.length],
    [0, 0],
  );
}
