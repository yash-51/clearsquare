import { areaIn, type DisplayAreaUnit, type ViewerData, type ViewerPlot } from './model';

const shreeGaneshPark = {
  projectId: 'a43b667d-4666-43bc-9668-7953d6f709c3',
  // This source plan's published area figures include a road share.
  layoutRevisionId: '2726fdcc-057b-4268-8370-974dfcab3937',
};

type PlotAreaContext = Pick<ViewerData, 'project' | 'revision'>;

export function projectDisplayAreaUnit({ project, revision }: PlotAreaContext): DisplayAreaUnit {
  if (project.id === '88a86eaf-4b13-4cc9-a1b6-fea46214208f') return 'are';
  if (
    project.id === '39fda00f-39c2-47a5-a77d-4c5b87b52d19' &&
    revision.id === '778bc30c-79a9-4e55-8d76-3835fd10a755'
  )
    return 'are';
  return project.id === shreeGaneshPark.projectId &&
    revision.id === shreeGaneshPark.layoutRevisionId
    ? 'are'
    : project.area_unit;
}

export function confirmedNetAreaSqFt(data: PlotAreaContext, plot: ViewerPlot): number | undefined {
  // The project operator confirmed this net area for Plot 01.
  if (
    data.project.id === shreeGaneshPark.projectId &&
    data.revision.id === shreeGaneshPark.layoutRevisionId &&
    plot.label === '01' &&
    areaIn(plot, 'sq_m') === 150
  ) {
    return 1344;
  }
}
