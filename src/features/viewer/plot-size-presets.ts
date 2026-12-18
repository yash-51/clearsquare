import { areaIn, areaLabels, type DisplayAreaUnit, type ViewerPlot } from './model';

export type PlotSizePreset = {
  id: string;
  label: string;
  min: string;
  max: string;
};

const baseStep: Record<DisplayAreaUnit, number> = { are: 1, sq_ft: 500, sq_yd: 50, sq_m: 50 };
const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function plotSizePresets(plots: ViewerPlot[], unit: DisplayAreaUnit): PlotSizePreset[] {
  const areas = plots.flatMap((plot) => {
    const area = areaIn(plot, unit);
    return area === null || !Number.isFinite(area) || area <= 0 ? [] : [area];
  });
  if (!areas.length) return [];

  const groupAreas = (step: number) => {
    const groups = new Map<number, { min: number; max: number }>();
    for (const area of areas) {
      const key = Math.floor(area / step);
      const group = groups.get(key);
      if (group) {
        group.min = Math.min(group.min, area);
        group.max = Math.max(group.max, area);
      } else {
        groups.set(key, { min: area, max: area });
      }
    }
    return groups;
  };

  // Keep the choices compact when a project spans many different sizes.
  let step = baseStep[unit];
  let groups = groupAreas(step);
  while (groups.size > 8) {
    step *= 2;
    groups = groupAreas(step);
  }

  return [...groups.entries()].sort(([a], [b]) => a - b).map(([key, { min, max }]) => {
    const low = numberFormat.format(min);
    const high = numberFormat.format(max);
    return {
      id: `size-${step}-${key}`,
      label: `${low === high ? low : `${low}–${high}`} ${areaLabels[unit]}`,
      min: String(min),
      max: String(max),
    };
  });
}
