'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { layoutExtent } from '@/features/alignment/layout-extent';
import type { PlacementTransform } from '@/features/alignment/visual-model';
import type { PreparedLayout } from '@/features/layouts/validation';
import { polygonArea, polygonCentroid, type Point } from '@/lib/geometry';
import {
  defaultLayoutDecoration,
  layoutAssetCatalog,
  grassAreaSchema,
  maxGrassAreas,
  maxGrassVertices,
  layoutDecorationSchema,
  maxPlacedLayoutAssets,
  roadLabelText,
  type LayoutDecoration,
  type PlacedLayoutAsset,
  type RoadLabel,
} from '../layout-decoration';
import {
  roadLabelGuides,
  roadMarkingFits,
  snapRoadLabel,
  snapRoadMarking,
  snapTreeRow,
  treeRowPoints,
} from '../layout-linework';
import { fitsBetweenObstacles, roadsideObstacles } from '../road-decoration';
import { roadsideTreeIndex } from '../tree-artwork';
import type { ViewerData } from '../model';
import type { ViewerMapProps } from './viewer-map';

type Section = 'roads' | 'trees' | 'objects';
type Drawing = {
  kind: 'marking' | 'centre' | 'tree' | 'row' | 'label' | 'move' | 'grass' | 'shrub';
  points: Point[];
};
type Feedback = { error: boolean; text: string };
type AssetSelection = NonNullable<ViewerMapProps['assetSelection']>;

function rowCenter(trees: PlacedLayoutAsset[]): Point {
  const x = trees.map((tree) => tree.x),
    y = trees.map((tree) => tree.y);
  return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2];
}

export function useLayoutAssets(
  data: ViewerData,
  layout: PreparedLayout,
  initialVersion: string | null,
  transform: PlacementTransform | null,
) {
  const [draft, setDraft] = useState(data.layoutDecoration ?? defaultLayoutDecoration);
  const [baseline, setBaseline] = useState(draft);
  const [version, setVersion] = useState(initialVersion);
  const [history, setHistory] = useState<LayoutDecoration[]>([]);
  const [section, setSection] = useState<Section>('roads');
  const [selectedId, setSelectedId] = useState('');
  const [treeIds, setTreeIds] = useState<string[]>([]);
  const [newTreeScale, setNewTreeScale] = useState(1);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [treeCount, setTreeCount] = useState(8);
  const [snapRows, setSnapRows] = useState(true);
  const [snapped, setSnapped] = useState(false);
  const [width, setWidth] = useState('18');
  const [unit, setUnit] = useState<'FT' | 'M'>('FT');
  const [kind, setKind] = useState<PlacedLayoutAsset['kind']>('tree');
  const [saving, setSaving] = useState(false);
  const saveInFlight = useRef(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [moving, setMoving] = useState<{ id: string; point: Point } | null>(null);
  const draftKey = `clearsquare:asset-draft:${data.project.id}:${data.revision.id}`;
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (!raw) return;
      const pending = JSON.parse(raw);
      const parsed = layoutDecorationSchema.safeParse(pending.decoration);
      if (!parsed.success || (pending.version !== null && typeof pending.version !== 'string'))
        return;
      setDraft(parsed.data);
      setVersion(pending.version);
      setFeedback({ error: false, text: 'Recovered the unsaved edits from this tab.' });
    } catch {
      // Storage may be disabled. The editor can still keep changes in memory.
    }
  }, [draftKey]);
  const roads = useMemo(() => data.features.filter(({ kind }) => kind === 'road'), [data.features]);
  const guides = useMemo(() => roadLabelGuides(roads), [roads]);
  const roadRings = useMemo(() => roads.map(({ ring }) => ring), [roads]);
  const obstacles = useMemo(
    () =>
      roadsideObstacles([
        ...data.features.filter(({ kind }) => kind !== 'boundary').map(({ ring }) => ring),
        ...data.plots.map(({ ring }) => ring),
      ]),
    [data.features, data.plots],
  );
  const extent = useMemo(() => layoutExtent(layout), [layout]);
  const clearance = (2.2 * extent.longest) / (transform?.span_metres ?? 800);
  const rows = useMemo(() => {
    const grouped = new Map<string, PlacedLayoutAsset[]>();
    for (const asset of draft.placed) {
      if (!asset.treeRowId) continue;
      const row = grouped.get(asset.treeRowId) ?? [];
      row.push(asset);
      grouped.set(asset.treeRowId, row);
    }
    return [...grouped].map(([id, trees], i) => ({
      id,
      trees,
      center: rowCenter(trees),
      name: `Tree row ${i + 1}`,
    }));
  }, [draft.placed]);
  const row = rows.find(({ id }) => id === selectedId);
  const label = draft.roadLabels?.find(({ id }) => id === selectedId);
  const object = draft.placed.find(({ id }) => id === selectedId);
  const labelText = `${Number(width)} ${unit}`;
  const labelValid =
    /^\d{1,3}(\.\d{0,2})?$/.test(width.trim()) && roadLabelText.safeParse(labelText).success;
  const points = drawing?.points ?? [];
  const twoPoints = points.length === 2 ? ([points[0], points[1]] as [Point, Point]) : null;
  const centreMarking =
    drawing?.kind === 'centre' && twoPoints ? snapRoadMarking(twoPoints, guides) : undefined;
  const selectedTrees = row?.trees.map(({ id }) => id) ?? treeIds;
  const selectedScales = new Set(
    selectedTrees.map((id) => {
      const index = roadsideTreeIndex(id);
      return index === undefined
        ? draft.placed.find((tree) => tree.id === id)?.scale
        : (draft.roadsideTreeEdits?.[index] ?? 1);
    }),
  );
  const selectionScale = selectedScales.size === 1 ? [...selectedScales][0] : undefined;
  const canGroupTrees =
    treeIds.length >= 2 && treeIds.every((id) => roadsideTreeIndex(id) === undefined);
  const capacity = maxPlacedLayoutAssets - draft.placed.length;
  const objectStartRing = roads[0]?.ring ?? data.plots[0]?.ring;

  function onLayout([x, y]: Point) {
    const { minX, minY, width, height, longest } = extent;
    const margin = longest * 0.15;
    return (
      x >= minX - margin &&
      x <= minX + width + margin &&
      y >= minY - margin &&
      y <= minY + height + margin
    );
  }

  const plantingClearance = clearance * newTreeScale;
  const spacingCapacity = twoPoints
    ? 1 +
      Math.floor(
        Math.hypot(twoPoints[1][0] - twoPoints[0][0], twoPoints[1][1] - twoPoints[0][1]) /
          (plantingClearance * 1.4),
      )
    : 0;
  const previewTrees =
    drawing?.kind === 'row' && twoPoints
      ? treeRowPoints(
          ...twoPoints,
          Math.min(treeCount, capacity, spacingCapacity),
          obstacles,
          plantingClearance,
        ).filter(
          ([x, y]) =>
            onLayout([x, y]) &&
            !draft.placed.some(
              (asset) =>
                Math.hypot(asset.x - x, asset.y - y) <
                (plantingClearance + clearance * asset.scale) * 0.65,
            ),
        )
      : [];

  function remember(next: LayoutDecoration) {
    try {
      if (next === baseline) sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, JSON.stringify({ decoration: next, version }));
    } catch {
      // A storage failure should not block editing.
    }
  }
  function commit(next: LayoutDecoration, message?: string) {
    remember(next);
    setHistory((current) => [...current.slice(-19), draft]);
    setDraft(next);
    setFeedback(message ? { error: false, text: message } : null);
  }
  function fail(text: string) {
    setFeedback({ error: true, text });
  }
  function cancel() {
    setDrawing(null);
    setMoving(null);
    setFeedback(null);
  }
  function select(id: string) {
    setSelectedId(id);
    setTreeIds([]);
    setFeedback(null);
    const target = draft.roadLabels?.find((item) => item.id === id);
    if (target) {
      const [width, unit] = target.text.split(' ');
      setWidth(width);
      setUnit(unit === 'M' ? 'M' : 'FT');
    }
  }
  function selectMapItem(id: string) {
    if (section !== 'trees' || rows.some((item) => item.id === id)) {
      select(id);
      return;
    }
    setSelectedId('');
    setFeedback(null);
    setTreeIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }
  function switchSection(next: Section) {
    cancel();
    setSelectedId('');
    setTreeIds([]);
    setSection(next);
  }
  function start(kind: Drawing['kind']) {
    setSnapped(false);
    setFeedback(null);
    setDrawing({ kind, points: [] });
  }
  function align(points: [Point, Point], reportFailure: boolean) {
    const aligned = snapTreeRow(points, roadRings, obstacles, plantingClearance);
    if (aligned) {
      setSnapped(true);
      setDrawing({ kind: 'row', points: aligned });
      setFeedback(null);
    } else if (reportFailure) {
      fail('No clear road edge nearby. Drag the endpoints or keep this row freehand.');
    }
    return Boolean(aligned);
  }
  function moveRow(id: string, point: Point) {
    const moving = rows.find((item) => item.id === id);
    if (!moving) return;
    const dx = point[0] - moving.center[0],
      dy = point[1] - moving.center[1];
    const others = draft.placed.filter((asset) => asset.treeRowId !== id);
    const moved = moving.trees.map((tree) => ({ ...tree, x: tree.x + dx, y: tree.y + dy }));
    if (
      moved.some(
        ({ x, y, scale }) =>
          !onLayout([x, y]) ||
          !fitsBetweenObstacles([x, y], obstacles, clearance * scale) ||
          others.some((asset) => Math.hypot(asset.x - x, asset.y - y) < clearance * 1.25),
      )
    )
      return;
    const updates = new Map(moved.map((tree) => [tree.id, tree]));
    return { ...draft, placed: draft.placed.map((asset) => updates.get(asset.id) ?? asset) };
  }
  const previewDraft = moving ? (moveRow(moving.id, moving.point) ?? draft) : draft;

  function placeLabel(point: Point) {
    if (!labelValid) {
      fail('Enter a width between 0.01 and 999.99.');
      return;
    }
    const anchor = snapRoadLabel(point, guides, draft.roadMarkings ?? []);
    if (!anchor) {
      fail(
        'Pick a straight section inside a road. For irregular roads, draw a freehand marking first.',
      );
      return;
    }
    const next: RoadLabel = { ...anchor, id: label?.id ?? crypto.randomUUID(), text: labelText };
    commit(
      {
        ...draft,
        roadLabels: [...(draft.roadLabels ?? []).filter(({ id }) => id !== next.id), next],
      },
      `${next.text} placed on the road.`,
    );
    setSelectedId(next.id);
    setDrawing(null);
  }
  function addPoint(point: Point) {
    if (!drawing || saving) return;
    if (drawing.kind === 'label') {
      placeLabel(point);
      return;
    }
    if (drawing.kind === 'shrub') {
      if (capacity <= 0 || !onLayout(point) || !fitsBetweenObstacles(point, obstacles, clearance)) {
        fail('Choose an open spot clear of plots and roads.');
        return;
      }
      const id = crypto.randomUUID();
      const [x, y] = point;
      commit(
        {
          ...draft,
          placed: [
            ...draft.placed,
            { id, kind, x, y, scale: 1, rotation: 0 },
          ],
        },
        `${layoutAssetCatalog[kind]} added.`,
      );
      setSelectedId(id);
      setDrawing(null);
      return;
    }
    if (drawing.kind === 'tree') {
      if (capacity <= 0) {
        fail('This layout has reached its placed asset limit.');
        return;
      }
      const [x, y] = point;
      if (
        !onLayout(point) ||
        !fitsBetweenObstacles(point, obstacles, plantingClearance) ||
        draft.placed.some(
          (asset) =>
            Math.hypot(asset.x - x, asset.y - y) <
            (plantingClearance + clearance * asset.scale) * 0.65,
        )
      ) {
        fail('Choose an open spot clear of plots, roads and other placed assets.');
        return;
      }
      const tree: PlacedLayoutAsset = {
        id: crypto.randomUUID(),
        kind: 'tree',
        x,
        y,
        scale: newTreeScale,
        rotation: 0,
      };
      commit(
        { ...draft, placed: [...draft.placed, tree] },
        'Tree added. Click to place another or select Done.',
      );
      setSelectedId('');
      setTreeIds([tree.id]);
      return;
    }
    if (drawing.kind === 'move') {
      const next = moveRow(selectedId, point);
      if (!next) {
        fail('Keep every tree clear of plots, roads and other placed assets.');
        return;
      }
      commit(next, 'Tree row moved.');
      setDrawing(null);
      return;
    }
    const last = points.at(-1);
    if (
      (drawing.kind === 'grass' && !onLayout(point)) ||
      points.length >=
        (drawing.kind === 'grass' ? maxGrassVertices : drawing.kind === 'marking' ? 24 : 2) ||
      (last && Math.hypot(last[0] - point[0], last[1] - point[1]) < extent.longest * 0.0001)
    )
      return;
    if (drawing.kind === 'row' && last && snapRows && align([last, point], false)) return;
    setDrawing({ ...drawing, points: [...points, point] });
    setFeedback(null);
  }
  function finish() {
    if (drawing?.kind === 'grass') {
      const ring = [...points, points[0]];
      const area = grassAreaSchema.safeParse({ id: crypto.randomUUID(), ring });
      if (
        !area.success ||
        polygonArea(ring) <= 0 ||
        (draft.grassAreas?.length ?? 0) >= maxGrassAreas
      ) {
        fail('Draw at least three distinct corners around an open area.');
        return;
      }
      commit(
        { ...draft, grassAreas: [...(draft.grassAreas ?? []), area.data] },
        'Grass area added.',
      );
      setDrawing(null);
      return;
    }
    if (drawing?.kind === 'marking' || drawing?.kind === 'centre') {
      const path = drawing.kind === 'centre' ? centreMarking : points;
      if (!path || !roadMarkingFits(path, roadRings)) {
        fail('Keep the whole marking inside one road.');
        return;
      }
      const marking = { id: crypto.randomUUID(), points: path };
      commit(
        { ...draft, roadMarkings: [...(draft.roadMarkings ?? []), marking] },
        'Road marking added.',
      );
    } else if (drawing?.kind === 'row' && previewTrees.length >= 2) {
      const treeRowId = crypto.randomUUID();
      const trees = previewTrees.map(([x, y]): PlacedLayoutAsset => ({
        id: crypto.randomUUID(),
        kind: 'tree',
        treeRowId,
        x,
        y,
        rotation: 0,
        scale: newTreeScale,
      }));
      commit(
        { ...draft, placed: [...draft.placed, ...trees] },
        `${trees.length} trees added as one row.`,
      );
      setSelectedId(treeRowId);
      setTreeIds([]);
    }
    setDrawing(null);
  }
  function removeAssets(ids: string[], message: string) {
    commit({ ...draft, placed: draft.placed.filter(({ id }) => !ids.includes(id)) }, message);
    setSelectedId('');
    setTreeIds([]);
    setDrawing(null);
  }
  function updateTrees(scale: number) {
    const ids = new Set(selectedTrees);
    if (!ids.size) return;
    const roadsideTreeEdits = { ...draft.roadsideTreeEdits };
    for (const id of ids) {
      const index = roadsideTreeIndex(id);
      if (index === undefined) continue;
      if (scale === 1) delete roadsideTreeEdits[index];
      else roadsideTreeEdits[index] = scale;
    }
    commit(
      {
        ...draft,
        roadsideTreeEdits: Object.keys(roadsideTreeEdits).length ? roadsideTreeEdits : undefined,
        placed:
          scale === 0
            ? draft.placed.filter(({ id }) => !ids.has(id))
            : draft.placed.map((asset) => (ids.has(asset.id) ? { ...asset, scale } : asset)),
      },
      scale === 0
        ? `${ids.size} ${ids.size === 1 ? 'tree' : 'trees'} removed.`
        : `Tree size set to ${Math.round(scale * 100)}%.`,
    );
    if (scale === 0) {
      setSelectedId('');
      setTreeIds([]);
    }
  }
  function groupTrees() {
    if (!canGroupTrees) return;
    const ids = new Set(treeIds);
    const treeRowId = crypto.randomUUID();
    commit(
      {
        ...draft,
        placed: draft.placed.map((asset) => (ids.has(asset.id) ? { ...asset, treeRowId } : asset)),
      },
      `${ids.size} trees grouped. Drag the row handle to move them together.`,
    );
    setSelectedId(treeRowId);
    setTreeIds([]);
    setDrawing(null);
  }
  function editObject(id: string, values: Partial<PlacedLayoutAsset>) {
    commit({
      ...draft,
      placed: draft.placed.map((asset) => (asset.id === id ? { ...asset, ...values } : asset)),
    });
  }
  function addObject() {
    if (kind !== 'tree' && kind !== 'gate' && kind !== 'sign' && capacity > 0) {
      start('shrub');
      return;
    }
    if (!objectStartRing || capacity <= 0) return;
    const [x, y] = polygonCentroid(objectStartRing);
    const id = crypto.randomUUID();
    commit({ ...draft, placed: [...draft.placed, { id, x, y, kind, scale: 1, rotation: 0 }] });
    setSelectedId(id);
  }
  async function save() {
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setSaving(true);
    setFeedback(null);
    remember(draft);
    try {
      const response = await fetch(
        `/preview/projects/${data.project.id}/${data.revision.id}/assets`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ expectedVersion: version, decoration: draft }),
          signal: AbortSignal.timeout(16_000),
          redirect: 'manual',
        },
      );
      if (response.type === 'opaqueredirect') {
        fail('Sign in again in another tab, then retry saving here.');
        return;
      }
      const result = await response.json();
      if (typeof result?.error === 'string') {
        fail(result.error);
        return;
      }
      if (!response.ok || typeof result?.version !== 'string')
        throw new Error('Invalid save response');
      setBaseline(draft);
      setVersion(result.version);
      setHistory([]);
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        /* Storage is optional. */
      }
      setFeedback({ error: false, text: 'Saved to this layout revision.' });
    } catch (error) {
      fail(
        error instanceof DOMException &&
          (error.name === 'TimeoutError' || error.name === 'AbortError')
          ? 'Saving took too long. Your draft is still in this tab. Try saving again.'
          : 'Could not reach the save endpoint. Your draft is still in this tab.',
      );
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  }

  const items: AssetSelection['items'] =
    section === 'roads'
      ? []
      : section === 'trees'
        ? [
            ...draft.placed
              .filter(({ kind }) => kind === 'tree')
              .map(({ id, x, y }, i) => ({
                id,
                point: [x, y] as Point,
                label: `Select tree ${i + 1}`,
                marker: '',
                tree: true,
                draggable: !row,
              })),
            ...(row
              ? [
                  {
                    id: row.id,
                    point: row.center,
                    label: `Move ${row.name.toLowerCase()} (${row.trees.length} trees)`,
                    marker: '↔',
                    draggable: true,
                  },
                ]
              : []),
          ]
        : draft.placed.map(({ id, x, y, kind }, i) => ({
            id,
            point: [x, y],
            label: `Select ${layoutAssetCatalog[kind].toLowerCase()} ${i + 1}`,
            marker: String(i + 1),
            draggable: true,
          }));
  const selection: AssetSelection = {
    items,
    selectedId,
    selectedTreeIds: selectedTrees,
    trees: section === 'trees',
    onRoadLabelSelect: section === 'roads' && !drawing && !saving ? select : undefined,
    onSelect: saving ? () => {} : selectMapItem,
    highlights: row
      ? previewDraft.placed
          .filter(({ treeRowId }) => treeRowId === row.id)
          .map(({ x, y }) => [x, y])
      : [],
    onMove: !saving && !drawing && row ? (id, point) => setMoving({ id, point }) : undefined,
    onMoveEnd:
      !saving && !drawing
        ? (id, point) => {
            setMoving(null);
            if (id === row?.id) {
              const next = moveRow(id, point);
              if (next) commit(next, 'Tree row moved.');
              else
                fail(
                  'Move cancelled. Keep every tree clear of plots, roads and other placed assets.',
                );
              return;
            }
            if (section === 'trees') {
              const tree = draft.placed.find((item) => item.id === id);
              if (
                !tree ||
                !onLayout(point) ||
                !fitsBetweenObstacles(point, obstacles, clearance * tree.scale) ||
                draft.placed.some(
                  (other) =>
                    other.id !== id &&
                    Math.hypot(other.x - point[0], other.y - point[1]) <
                      (tree.scale + other.scale) * clearance * 0.65,
                )
              ) {
                fail('Keep trees clear of plots, roads and other placed assets.');
                return;
              }
              setTreeIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
            }
            const target = draft.placed.find((asset) => asset.id === id);
            if (
              target?.kind === 'shrub' &&
              !fitsBetweenObstacles(point, obstacles, clearance * target.scale)
            ) {
              fail('Keep shrub clusters clear of plots and roads.');
              return;
            }
            if (onLayout(point)) editObject(id, { x: point[0], y: point[1] });
          }
        : undefined,
    drawing: drawing
      ? {
          points,
          outline: centreMarking,
          onPoint: addPoint,
          trees: drawing.kind === 'row' ? previewTrees : undefined,
          onMovePoint:
            drawing.kind === 'row' ||
            drawing.kind === 'marking' ||
            drawing.kind === 'centre' ||
            drawing.kind === 'grass'
              ? (index, point) => {
                  setSnapped(false);
                  setDrawing((current) =>
                    current && (current.kind !== 'grass' || onLayout(point))
                      ? {
                          ...current,
                          points: current.points.map((existing, i) =>
                            i === index ? point : existing,
                          ),
                        }
                      : current,
                  );
                }
              : undefined,
          handles: points.map((_, i) =>
            drawing.kind === 'row'
              ? i === 0
                ? 'Drag tree row start'
                : 'Drag tree row end'
              : drawing.kind === 'grass'
                ? `Drag grass corner ${i + 1}`
                : `Drag road marking point ${i + 1}`,
          ),
        }
      : undefined,
  };

  return {
    draft,
    section,
    switchSection,
    dirty: draft !== baseline,
    saving,
    feedback,
    selectedId,
    select,
    selection,
    rows,
    row,
    object,
    label,
    drawing,
    points,
    twoPoints,
    capacity,
    width,
    unit,
    setWidth,
    setUnit,
    labelValid,
    treeCount,
    setTreeCount,
    snapRows,
    setSnapRows,
    snapped,
    previewTrees,
    centreMarking,
    treeSelectionCount: selectedTrees.length,
    selectionScale,
    canGroupTrees,
    updateTrees,
    newTreeScale,
    setNewTreeScale,
    kind,
    setKind,
    roads,
    objectStartRing,
    undoDraft: history.at(-1),
    commit,
    start,
    finish,
    cancel,
    save,
    groupTrees,
    removeAssets,
    editObject,
    addObject,
    align: () => {
      if (twoPoints) align(twoPoints, true);
    },
    undoPoint: () => {
      setSnapped(false);
      setDrawing((current) => current && { ...current, points: current.points.slice(0, -1) });
      setFeedback(null);
    },
    undo: () => {
      const previous = history.at(-1);
      if (!previous) return;
      remember(previous);
      setDraft(previous);
      setHistory((current) => current.slice(0, -1));
      setSelectedId('');
      setTreeIds([]);
      setFeedback({ error: false, text: 'Last edit undone.' });
    },
    updateLabel: () => {
      if (!label || !labelValid) return;
      commit(
        {
          ...draft,
          roadLabels: draft.roadLabels?.map((item) =>
            item.id === label.id ? { ...item, text: labelText } : item,
          ),
        },
        'Road label updated.',
      );
    },
  };
}
