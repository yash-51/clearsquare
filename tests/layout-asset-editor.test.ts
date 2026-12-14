import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Point } from '@/lib/geometry';
import { layoutDecorationSchema, type RoadLabel } from '@/features/viewer/layout-decoration';
import type { ViewerData } from '@/features/viewer/model';
import { shreeGaneshRoadLabelDirections } from '@/features/viewer/shree-ganesh-artwork';
import { roadsideObstacles } from '@/features/viewer/road-decoration';
import { createRoadsideArtwork, roadsideTreeMarkers } from '@/features/viewer/plan-artwork';
import {
  layoutRoadLabels,
  lineMidpoint,
  roadLabelGuides,
  roadMarkingFits,
  snapRoadLabel,
  snapRoadMarking,
  snapTreeRow,
  treeRowPoints,
} from '@/features/viewer/layout-linework';

const horizontal: Point[] = [
  [0, 0],
  [100, 0],
  [100, 10],
  [0, 10],
  [0, 0],
];
const vertical: Point[] = [
  [53, 12],
  [61, 12],
  [61, 70],
  [53, 70],
  [53, 12],
];
const roads = roadLabelGuides([
  { key: 'main', ring: horizontal },
  { key: 'branch', ring: vertical },
]);
const id = 'be3fc17b-89b2-4fb0-8265-2498b2d6b8cb';
const identity = (point: Point) => point;

test('centred markings project both endpoints to the same branch and freehand keeps the chosen offset', () => {
  const freehand: [Point, Point] = [
    [20, 2],
    [80, 3],
  ];
  const centred = snapRoadMarking(freehand, roads);
  assert.deepEqual(centred, [
    [20, 5],
    [80, 5],
  ]);
  assert.ok(roadMarkingFits(freehand, [horizontal]));
  assert.deepEqual(freehand, [
    [20, 2],
    [80, 3],
  ]);
  assert.equal(
    snapRoadMarking(
      [
        [20, 2],
        [57, 24],
      ],
      roads,
    ),
    undefined,
  );
});

test('generated tree deletion hides only the chosen tree and resizing preserves other tree identities', () => {
  const trees = [
    { point: [1, 1] as Point, radius: 2 },
    { point: [18, 1] as Point, radius: 2 },
  ];
  const before = createRoadsideArtwork(trees, identity, 1);
  const decoration = { automaticTrees: true, placed: [], roadsideTreeEdits: { 0: 0, 1: 1.5 } };
  assert.ok(layoutDecorationSchema.safeParse(decoration).success);
  assert.equal(
    layoutDecorationSchema.safeParse({ ...decoration, roadsideTreeEdits: { 0: 0.3 } }).success,
    false,
  );
  const edited = createRoadsideArtwork(trees, identity, 1, decoration.roadsideTreeEdits);
  assert.deepEqual(
    roadsideTreeMarkers(trees, decoration).map(({ id }) => id),
    ['roadside:1'],
  );
  assert.ok(
    edited.treeVolumes.features.every(({ properties }) => properties?.editorId === 'roadside:1'),
  );
  assert.ok(
    Number(edited.treeVolumes.features.at(-1)?.properties?.height) >
      Number(before.treeVolumes.features.at(-1)?.properties?.height),
  );
});

test('road labels snap to the selected branch, avoid the ends, and update the generic source label', () => {
  const anchor = snapRoadLabel([54, 31], roads, []);
  assert.ok(anchor);
  assert.equal(anchor.roadKey, 'branch');
  assert.deepEqual(lineMidpoint(anchor.points), [57, 31]);
  assert.equal(snapRoadLabel([54, 11], roads, []), undefined);
  const nearEnd = snapRoadLabel([3, 6], roads, []);
  assert.ok(nearEnd);
  assert.ok(lineMidpoint(nearEnd.points)[0] > 3);
  const base = ['main', 'branch'].map((id) => ({
    id,
    text: 'Existing road',
    kind: 'road',
    rotation: 0,
    position: [0, 0] as Point,
    ends: [
      [0, 0],
      [100, 0],
    ] as [Point, Point],
  }));
  const draft = {
    automaticTrees: true,
    placed: [],
    roadLabels: [{ id, ...anchor, text: '18 FT' }],
  };
  assert.equal(layoutDecorationSchema.safeParse(draft).success, true);
  assert.equal(
    layoutDecorationSchema.safeParse({ ...draft, roadLabels: [{ id, ...anchor, text: '0 FT' }] })
      .success,
    false,
  );
  const labels = layoutRoadLabels(base, draft, identity);
  assert.deepEqual(
    labels.map(({ id }) => id),
    ['main', id],
  );
  assert.equal(Math.abs(labels[1].rotation), 90);
});

test('tree rows snap parallel to the nearby road and skip blocked or too-close positions', () => {
  const row = snapTreeRow(
    [
      [13, 12],
      [85, 17],
    ],
    [horizontal],
    roadsideObstacles([horizontal]),
    2,
  );
  assert.ok(row);
  assert.equal(row[0][1], row[1][1]);
  assert.ok(row[0][1] >= 12);
  const plot: Point[] = [
    [40, 12],
    [60, 12],
    [60, 21],
    [40, 21],
    [40, 12],
  ];
  const trees = treeRowPoints(...row, 9, roadsideObstacles([horizontal, plot]), 2);
  assert.ok(trees.length >= 2 && trees.length < 9);
  assert.ok(trees.every(([x, y]) => y === row[0][1] && (x <= 38 || x >= 62)));
  assert.equal(
    snapTreeRow(
      [
        [13, 120],
        [85, 127],
      ],
      [horizontal],
      roadsideObstacles([horizontal]),
      2,
    ),
    undefined,
  );
});

test('Shree Ganesh branch, entrance and crossroad labels face their intended direction', () => {
  const project = {
    id: 'a43b667d-4666-43bc-9668-7953d6f709c3',
  } as ViewerData['project'];
  const revision = {
    id: '2726fdcc-057b-4268-8370-974dfcab3937',
  } as ViewerData['revision'];
  const label = (id: string, text: string, x: number, y: number): RoadLabel => ({
    id,
    text,
    roadKey: 'road-2',
    points: [[x, y], [x + 2, y + 2]],
  });
  const labels = [
    label('left', '18 FT', 15, 40),
    label('inside', '20 FT', 90, 60),
    label('branch', '16 FT', 10, 15),
    label('entry', '20 FT', 90, 90),
    label('right', '18 FT', 80, 40),
  ];
  const directions = shreeGaneshRoadLabelDirections({ project, revision }, labels);
  assert.deepEqual(directions, new Set(['branch', 'right', 'entry']));
  assert.equal(
    shreeGaneshRoadLabelDirections({ project, revision: { ...revision, id: 'old' } }, labels),
    undefined,
  );
});
