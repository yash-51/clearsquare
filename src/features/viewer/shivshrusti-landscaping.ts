import seed from '@/fixtures/shivshrusti-landscaping.json';
import type { ViewerData } from './model';
import {
  defaultLayoutDecoration,
  layoutDecorationSchema,
  maxPlacedLayoutAssets,
} from './layout-decoration';

const projectId = '39fda00f-39c2-47a5-a77d-4c5b87b52d19';
const sourceRevisionId = '778bc30c-79a9-4e55-8d76-3835fd10a755';
const planting = layoutDecorationSchema.parse({
  automaticTrees: true,
  grassAreas: seed.grassAreas,
  placed: seed.shrubs,
});

export function usesShivShrustiTrees(data: Pick<ViewerData, 'project'>) {
  return data.project.id === projectId;
}

/** The traced hatched areas are tied to the imported revision's local coordinate system. */
export function shivShrustiDecoration(
  data: Pick<ViewerData, 'project' | 'revision' | 'layoutDecoration'>,
) {
  const current = data.layoutDecoration;
  if (!usesShivShrustiTrees(data) || data.revision.id !== sourceRevisionId || current?.grassAreas)
    return current;

  const base = current ?? defaultLayoutDecoration;
  return {
    ...base,
    grassAreas: planting.grassAreas,
    placed: [
      ...base.placed,
      ...planting.placed.filter(({ id }) => !base.placed.some((asset) => asset.id === id)),
    ].slice(0, maxPlacedLayoutAssets),
  };
}
