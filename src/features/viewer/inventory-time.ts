const inventoryClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  numberingSystem: 'latn',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});

/** The same project clock and plain text on the server and during hydration. */
export function formatInventoryTime(checkedAt: string | null | undefined): string | null {
  if (!checkedAt) return null;
  const date = new Date(checkedAt);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = inventoryClock.formatToParts(date);
  const hour = Number(parts.find((part) => part.type === 'hour')!.value);
  const minute = parts.find((part) => part.type === 'minute')!.value;
  return `${String(hour % 12 || 12).padStart(2, '0')}:${minute} ${hour >= 12 ? 'pm' : 'am'}`;
}
