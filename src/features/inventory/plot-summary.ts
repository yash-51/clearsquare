import type { PlotGeometry } from '@/lib/supabase/database.types';
export type InventoryPlot = Pick<
  PlotGeometry,
  'plot_id' | 'label' | 'aliases' | 'kind' | 'source_area' | 'area_unit'
>;
export function matchesPlotQuery(plot: Pick<InventoryPlot, 'label' | 'aliases'>, query: string) {
  const text = query
    .trim()
    .replace(/^plot\s*/i, '')
    .toLowerCase();
  return (
    plot.label.toLowerCase().includes(text) ||
    plot.aliases.some((alias) => alias.toLowerCase() === text)
  );
}
