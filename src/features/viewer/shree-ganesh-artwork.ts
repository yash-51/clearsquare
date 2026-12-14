import type { Point } from '@/lib/geometry';
import type { ViewerData } from './model';
import type { RoadLabel } from './layout-decoration';

export type PlanArtworkGuide = {
  roadKey: string;
  roads: { label: string; lines: Point[][] }[];
  treeRows: { start: Point; end: Point }[];
};

/** Illustration for the reviewed Wadki PDF revision, in its original page coordinates. */
export function shreeGaneshArtworkGuide(data: ViewerData): PlanArtworkGuide | undefined {
  if (
    data.project.id !== 'a43b667d-4666-43bc-9668-7953d6f709c3' ||
    data.revision.id !== '70087c1c-553e-401e-827d-c8dae5263c61' ||
    data.coordinates.unit !== 'pdf_points' ||
    data.coordinates.yAxis !== 'down'
  )
    return;

  const road = data.features.find((feature) => feature.kind === 'road');
  if (!road) return;
  return {
    roadKey: road.key,
    // The PDF identifies four 16 ft side roads, an 18 ft cross road and a 20 ft approach.
    // Leave the junction mouths blank, as in the shared illustrated road style.
    roads: [
      {
        label: '16 ft road',
        lines: [
          [
            [168, 377],
            [177, 653],
          ],
        ],
      },
      {
        label: '16 ft road',
        lines: [
          [
            [350, 372],
            [359, 652],
          ],
        ],
      },
      {
        label: '16 ft road',
        lines: [
          [
            [540, 367],
            [549, 651],
          ],
        ],
      },
      {
        label: '16 ft road',
        lines: [
          [
            [644, 272],
            [659, 496],
            [661.4, 505],
            [665.4, 652],
          ],
        ],
      },
      {
        label: '18 ft road',
        lines: [
          [
            [114, 688.2],
            [149, 688.1],
          ],
          [
            [198, 687.8],
            [333, 687.25],
          ],
          [
            [384, 687.03],
            [522, 686.4],
          ],
          [
            [573, 686.18],
            [641, 685.86],
          ],
          [
            [691, 685.64],
            [726, 685.48],
          ],
        ],
      },
      {
        label: '20 ft road',
        lines: [
          [
            [753.5, 716],
            [754.8, 1035],
          ],
        ],
      },
    ],
    treeRows: [
      // Upper run from 16 across the top row, then up past the outer curb to plot 01.
      { start: [68, 357], end: [607, 341] },
      { start: [616, 332], end: [612, 211] },
      { start: [631, 190], end: [716, 184] },
      // Right side of plots 01–05.
      { start: [743, 204], end: [759, 494] },
    ],
  };
}

// The current Shree Ganesh layout reads from the approach towards the plots.
export function shreeGaneshRoadLabelDirections(
  data: Pick<ViewerData, 'project' | 'revision'>,
  roadLabels: RoadLabel[] = [],
): ReadonlySet<string> | undefined {
  if (
    data.project.id !== 'a43b667d-4666-43bc-9668-7953d6f709c3' ||
    data.revision.id !== '2726fdcc-057b-4268-8370-974dfcab3937'
  ) {
    return;
  }

  const centre = ({ points: [a, b] }: RoadLabel, axis: 0 | 1) => (a[axis] + b[axis]) / 2;
  const reversed = new Set(roadLabels.filter(({ text }) => text === '16 FT').map(({ id }) => id));
  const crossroad = roadLabels
    .filter(({ text }) => text === '18 FT')
    .sort((a, b) => centre(b, 0) - centre(a, 0));
  const approach = roadLabels
    .filter(({ text }) => text === '20 FT')
    .sort((a, b) => centre(b, 1) - centre(a, 1));

  if (crossroad.length > 1) reversed.add(crossroad[0].id);
  if (approach[0]) reversed.add(approach[0].id);
  return reversed;
}
