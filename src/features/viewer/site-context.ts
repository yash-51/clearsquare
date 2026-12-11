import type { Point } from '@/lib/geometry';
import type { PlacementTransform } from '@/features/alignment/visual-model';
import type { ViewerData } from './model';
import { createPhaseTwoLayout, crystalCityPhaseTwo } from './crystal-city-phase-two';
import { supportsPhaseTwo } from './phase-two-placement';

function siteContext(phaseTwo: typeof crystalCityPhaseTwo) {
  return {
    phaseTwo,
    entrance: phaseTwo.entrance,
    accessRoad: [phaseTwo.entrance, phaseTwo.westCentre] as [Point, Point],
  };
}

const crystalCityContext = siteContext(crystalCityPhaseTwo);
export type SiteContext = typeof crystalCityContext;

/** Geographic annotations belong to this site/revision, never all imports of the same PDF. */
export function getSiteContext(
  data: Pick<ViewerData, 'project' | 'revision'>,
  phaseTwoPlacement?: PlacementTransform,
  landscaping = true,
): SiteContext | null {
  if (!supportsPhaseTwo(data)) return null;
  return phaseTwoPlacement
    ? siteContext(createPhaseTwoLayout(phaseTwoPlacement, landscaping))
    : crystalCityContext;
}

export function siteContextBounds(site: [Point, Point], context: SiteContext): [Point, Point] {
  const referenceRings = [
    ...context.phaseTwo.plots.features,
    ...context.phaseTwo.roads.features,
  ].flatMap(({ geometry }) => geometry.coordinates[0]);
  const points = [...site, ...referenceRings, context.phaseTwo.phaseLabel, ...context.accessRoad];
  return [
    [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))],
    [Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))],
  ];
}
