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
