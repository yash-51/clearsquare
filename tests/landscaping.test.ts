import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Point } from '@/lib/geometry';
import { grassArtwork } from '@/features/viewer/grass-artwork';
import { insideRing } from '@/features/viewer/landscape-geometry';
import { layoutDecorationSchema } from '@/features/viewer/layout-decoration';
import type { ViewerData } from '@/features/viewer/model';
import { placedAssetArtwork } from '@/features/viewer/placed-asset-artwork';
import {
  shivShrustiDecoration,
  usesShivShrustiTrees,
} from '@/features/viewer/shivshrusti-landscaping';
import { treeVolume } from '@/features/viewer/tree-artwork';
import { publicSnapshotSchema } from '@/features/publishing/model';

const target = {
  project: { id: '39fda00f-39c2-47a5-a77d-4c5b87b52d19' },
  revision: { id: '778bc30c-79a9-4e55-8d76-3835fd10a755' },
} as Pick<ViewerData, 'project' | 'revision'>;
const project = (p: Point) => p;

test('ShivShrusti planting follows the source revision and honors saved and removed assets', () => {
  const first = { automaticTrees: true, placed: [], roadsideTreeEdits: { 0: 1.5 } };
  const styled = shivShrustiDecoration({ ...target, layoutDecoration: first });
  assert.equal(styled?.grassAreas?.length, 2);
  assert.equal(styled?.placed.length, 3);
  assert.deepEqual(styled?.roadsideTreeEdits, first.roadsideTreeEdits);
  const removed = { ...first, grassAreas: [] };
  assert.equal(shivShrustiDecoration({ ...target, layoutDecoration: removed }), removed);
  assert.equal(
    shivShrustiDecoration({ ...target, revision: { ...target.revision, id: 'other' } }),
    undefined,
  );
  const other = { ...target, project: { ...target.project, id: 'other' } };
  assert.equal(shivShrustiDecoration(other), undefined);
  assert.equal(usesShivShrustiTrees(other), false);
  assert.equal(usesShivShrustiTrees(target), true);
});

test('the buyer snapshot accepts grass shapes and shrubs, with a label inside the grass', () => {
  const decoration = shivShrustiDecoration(target)!;
  assert.deepEqual(
    publicSnapshotSchema.shape.data.shape.layoutDecoration.parse(decoration),
    decoration,
  );
  const areas = decoration.grassAreas!;
  assert.equal(
    layoutDecorationSchema.safeParse({ ...decoration, grassAreas: [{ ...areas[0], ring: [] }] })
      .success,
    false,
  );
  const grass = grassArtwork(areas, project);
  assert.ok(grass.label && insideRing(grass.label, areas[1].ring));
  assert.ok(decoration.placed.every(({ x, y }) => insideRing([x, y], areas[1].ring)));
  const shrubs = placedAssetArtwork(decoration.placed, project, 0.08, 'down');
  assert.equal(shrubs.planting.treeVolumes.features.length, 108);
  assert.ok(shrubs.planting.treeVolumes.features.every((part) => !part.properties?.editorId));
  assert.ok(
    shrubs.planting.treeVolumes.features.every((part) => Number(part.properties?.height) < 2),
  );
});

test('the broadleaf canopy has multiple crowns and legacy trees retain their default form', () => {
  const before = treeVolume([0, 0], 2, 0, project, 1);
  const broadleaf = treeVolume([0, 0], 2, 0, project, 1, 'broadleaf');
  assert.equal(before.length, 5);
  assert.equal(broadleaf.length, 13);
  assert.deepEqual(before, treeVolume([0, 0], 2, 0, project, 1, 'standard'));
});
