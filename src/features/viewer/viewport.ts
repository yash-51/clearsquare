import type { Point } from '@/lib/geometry';

/** Read actual canvas dimensions: responsive media state may lag a resize event. */
export function viewerPadding(width: number, height: number, bottomInset: number) {
  const mobile = width <= 760,
    short = height <= 600;
  let padding = !mobile
    ? { top: 165, bottom: Math.max(215, bottomInset), left: 65, right: 85 }
    : short && width > height
      ? { top: 100, bottom: 140, left: 22, right: 70 }
      : { top: 190, bottom: Math.max(225, bottomInset), left: 22, right: 70 };
  const horizontal = Math.min(1, Math.max(0, width - 100) / (padding.left + padding.right));
  const vertical = Math.min(1, Math.max(0, height - 120) / (padding.top + padding.bottom));
  padding = {
    top: padding.top * vertical,
    bottom: padding.bottom * vertical,
    left: padding.left * horizontal,
    right: padding.right * horizontal,
  };
  return padding;
}

export const isMobilePortrait = (width: number, height: number) => width <= 760 && height > width;

/** The portrait fly-in lands on the plots with room for the buyer controls. */
export function mobileIntroPadding(width: number, height: number, bottomInset: number) {
  if (!isMobilePortrait(width, height)) return;
  return {
    top: Math.min(158, height * 0.2),
    bottom: Math.min(Math.max(145, bottomInset), height * 0.29),
    left: 36,
    right: 48,
  };
}

/** Fit projected plot vertices instead of the empty corners of a geographic bounding box. */
export function fitMobileIntro(
  points: Point[],
  width: number,
  height: number,
  bottomInset: number,
  orientation: { bearing: number; pitch: number },
  maxZoom: number,
  allowBearingAdjustment = true,
) {
  const frame = mobileIntroPadding(width, height, bottomInset);
  if (!frame) return;
  const availableWidth = width - frame.left - frame.right;
  const availableHeight = height - frame.top - frame.bottom;
  let best: { center: Point; bearing: number; zoom: number } | undefined;

  for (const offset of allowBearingAdjustment && orientation.pitch > 0 ? [0, -18, 18] : [0]) {
    const bearing = orientation.bearing + offset;
    const angle = (-bearing * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const [x, y] of points) {
      const u = x * cos - y * sin;
      const v = x * sin + y * cos;
      left = Math.min(left, u);
      right = Math.max(right, u);
      top = Math.min(top, v);
      bottom = Math.max(bottom, v);
    }
    if (!(right > left && bottom > top)) continue;
    const pixelsPerWorld = 512; // MapLibre's normalized world size at zoom zero.
    const zoom = Math.min(
      maxZoom,
      Math.log2(
        Math.min(availableWidth / (right - left), availableHeight / (bottom - top)) /
          pixelsPerWorld,
      ),
    );
    if (best && zoom < best.zoom + 0.08) continue;
    const worldSize = pixelsPerWorld * 2 ** zoom;
    const x = (left + right) / 2 - (frame.left - frame.right) / (2 * worldSize);
    const y = (top + bottom) / 2 - (frame.top - frame.bottom) / (2 * worldSize);
    best = { zoom, bearing, center: [x * cos + y * sin, y * cos - x * sin] };
  }
  return best;
}

/** Pan only enough to keep a plot's 224px summary above its anchor and clear of controls. */
export function plotSummaryPan(
  point: { x: number; y: number },
  width: number,
  height: number,
  popupHeight = 180,
): [number, number] {
  const padding = viewerPadding(width, height, 210);
  const clamp = (value: number, start: number, end: number) =>
    start > end ? (start + end) / 2 : Math.max(start, Math.min(end, value));
  const x = clamp(point.x, padding.left + 112, width - padding.right - 112);
  const y = clamp(point.y, padding.top + Math.max(180, popupHeight), height - padding.bottom - 20);
  return [point.x - x, point.y - y];
}

/** Leave space around landmark pins for their attached cards and mobile map controls. */
export function nearbyPadding(width: number, height: number, bottomInset: number) {
  const base = viewerPadding(width, height, bottomInset);
  if (width <= 760 && width > height) return base;
  return {
    top: Math.min(height * 0.32, width <= 760 ? 256 : 240),
    bottom: Math.min(height * 0.3, 220),
    left: Math.min(width * 0.2, width <= 760 ? 55 : 220),
    right: Math.min(width * 0.24, width <= 760 ? 78 : 200),
  };
}
