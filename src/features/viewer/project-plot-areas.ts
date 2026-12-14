import { areaIn, type DisplayAreaUnit, type ViewerData, type ViewerPlot } from './model';

export const roadShareAreaLabel = 'Plan area including road share';

const shreeGaneshPark = {
  projectId: 'a43b667d-4666-43bc-9668-7953d6f709c3',
  // This source plan's published area figures include a road share.
  layoutRevisionId: '2726fdcc-057b-4268-8370-974dfcab3937',
};

type PlotAreaContext = Pick<ViewerData, 'project' | 'revision'>;

export function projectDisplayAreaUnit({ project, revision }: PlotAreaContext): DisplayAreaUnit {
  return project.id === shreeGaneshPark.projectId && revision.id === shreeGaneshPark.layoutRevisionId
    ? 'are'
    : project.area_unit;
}

export function confirmedNetAreaSqFt(data: PlotAreaContext, plot: ViewerPlot): number | undefined {
  // The project operator confirmed this net area for Plot 01.
  if (
    projectDisplayAreaUnit(data) === 'are' &&
    plot.label === '01' &&
    areaIn(plot, 'sq_m') === 150
  ) {
    return 1344;
  }
}
