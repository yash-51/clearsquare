export type MapPoint = { x: number; y: number };
export type MapRect = MapPoint & { width: number; height: number };
export type NearbyCallout = MapRect & { id: string };

function overlaps(a: MapRect, b: MapRect, gap = 8) {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  );
}

/** Screen-space cards stay attached to real pins; crowded places retain a tappable pin. */
export function layoutNearbyCallouts(
  points: (MapPoint & { id: string; width: number; height: number })[],
  viewport: MapRect,
  blocked: MapRect[] = [],
): NearbyCallout[] {
  const occupied = [...blocked];
  const result: NearbyCallout[] = [];
  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
  for (const point of points) {
    if (
      point.x < viewport.x ||
      point.x > viewport.x + viewport.width ||
      point.y < viewport.y ||
      point.y > viewport.y + viewport.height ||
      point.width > viewport.width ||
      point.height > viewport.height
    )
      continue;
    const candidates = [
      [point.x - point.width / 2, point.y - point.height - 22],
      [point.x + 24, point.y - point.height / 2],
      [point.x - point.width - 24, point.y - point.height / 2],
      [point.x + 24, point.y - point.height - 22],
      [point.x - point.width - 24, point.y - point.height - 22],
      [point.x - point.width / 2, point.y + 22],
      [point.x - point.width, point.y - point.height - 22],
      [point.x, point.y + 22],
    ];
    for (const [x, y] of candidates) {
      const card = {
        id: point.id,
        x: clamp(x, viewport.x, viewport.x + viewport.width - point.width),
        y: clamp(y, viewport.y, viewport.y + viewport.height - point.height),
        width: point.width,
        height: point.height,
      };
      const coversPin = points.some(
        (pin) =>
          pin.x > card.x - 10 &&
          pin.x < card.x + card.width + 10 &&
          pin.y > card.y - 10 &&
          pin.y < card.y + card.height + 10,
      );
      if (coversPin || occupied.some((rect) => overlaps(card, rect))) continue;
      result.push(card);
      occupied.push(card);
      break;
    }
  }
  return result;
}
