import type { PlotGeometry, PlotPrice } from '@/lib/supabase/database.types';
import { priceBatchSchema, rupeesToPaise, type PriceChange } from './pricing-model';
const headers = ['plot_id', 'plot', 'amount_inr', 'basis', 'version'];
function cells(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let closed = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
        closed = true;
      } else cell += ch;
    } else if (ch === ',' || ch === '\n' || ch === '\r') {
      row.push(cell);
      cell = '';
      closed = false;
      if (ch !== ',') {
        if (row.some((c) => c.length)) rows.push(row);
        row = [];
        if (ch === '\r' && text[i + 1] === '\n') i++;
      }
    } else if (ch === '"' && cell === '' && !closed) quoted = true;
    else {
      if (closed || ch === '"') throw new Error('Malformed CSV quoting.');
      cell += ch;
    }
  }
  if (quoted) throw new Error('Unclosed CSV quote.');
  row.push(cell);
  if (row.some((c) => c.length)) rows.push(row);
  return rows;
}
export function parsePriceCsv(
  text: string,
  plots: Pick<PlotGeometry, 'plot_id' | 'label'>[],
): PriceChange[] {
  if (new TextEncoder().encode(text).length > 100000)
    throw new Error('CSV must be smaller than 100 KB.');
  const [head, ...rows] = cells(text.replace(/^\uFEFF/, ''));
  if (!head || head.join(',') !== headers.join(','))
    throw new Error(`Use these exact columns: ${headers.join(', ')}.`);
  const changes = rows.map((row, index) => {
    if (row.length !== headers.length) throw new Error(`Row ${index + 2}: expected five columns.`);
    const [id, label, amount, basis, version] = row;
    if (
      !plots.some(
        (p) =>
          p.plot_id === id &&
          (p.label === label || (/^[\s]*[=+@-]/.test(p.label) && `'${p.label}` === label)),
      )
    )
      throw new Error(
        `Row ${index + 2}: plot ID and label must match this layout. Combined parcels must remain combined.`,
      );
    if (!/^\d+$/.test(version)) throw new Error(`Row ${index + 2}: invalid version.`);
    return { plot_id: id, amount_paise: rupeesToPaise(amount), basis, version: Number(version) };
  });
  const parsed = priceBatchSchema.safeParse(changes);
  if (!parsed.success)
    throw new Error('CSV needs 1–500 unique plots, valid units and valid versions.');
  return parsed.data;
}
function quote(value: string) {
  // CSV opened in spreadsheets must never interpret a plot label as a formula.
  const safe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
export function exportPriceCsv(
  plots: Pick<PlotGeometry, 'plot_id' | 'label'>[],
  prices: PlotPrice[],
): string {
  const byPlot = new Map(prices.map((p) => [p.plot_id, p]));
  return (
    [
      headers.join(','),
      ...plots.map((p) => {
        const price = byPlot.get(p.plot_id);
        return [
          p.plot_id,
          p.label,
          price?.amount_paise == null ? '' : (price.amount_paise / 100).toFixed(2),
          price?.basis ?? 'total',
          String(price?.version ?? 0),
        ]
          .map(quote)
          .join(',');
      }),
    ].join('\r\n') + '\r\n'
  );
}
