'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Plus, X } from 'lucide-react';
import { polygonCentroid, type Point } from '@/lib/geometry';
import type { VisualPlacementEditor } from '@/features/alignment/visual-editor';
import { placeLayout, type PlacementTransform } from '@/features/alignment/visual-model';
import { saveVisualPlacement } from '@/features/alignment/visual-actions';
import { layoutExtent } from '@/features/alignment/layout-extent';
import BuyerViewer from './buyer-viewer';
import {
  defaultLayoutDecoration,
  layoutAssetCatalog,
  type PlacedLayoutAsset,
} from '../layout-decoration';
import { saveLayoutDecoration } from '../layout-decoration-action';
import { roadMarkingFits, treeRowPoints } from '../layout-linework';
import { BuyerPlacementPanel } from './buyer-placement-panel';
import styles from './buyer-layout-studio.module.css';

type PlacementEditor = ComponentProps<typeof VisualPlacementEditor>;

export function BuyerLayoutStudio({
  data,
  mapAccess,
  editor,
  decorationVersion,
  decorationUnavailable,
}: {
  data: ComponentProps<typeof BuyerViewer>['data'];
  mapAccess: ComponentProps<typeof BuyerViewer>['mapAccess'];
  editor: PlacementEditor;
  decorationVersion: string | null;
  decorationUnavailable: boolean;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<'placement' | 'assets' | null>(null);
  const [pickingPin, setPickingPin] = useState(false);
  const [transform, setTransform] = useState(editor.saved?.transform ?? null);
  const [placementBaseline, setPlacementBaseline] = useState(transform);
  const [imageryLocation, setImageryLocation] = useState(mapAccess?.placement ?? null);
  const [mapBudget, setMapBudget] = useState(editor.initialBudget);
  const [opacity, setOpacity] = useState(85);
  const [notes, setNotes] = useState(editor.saved?.phase_note ?? '');
  const [notesBaseline, setNotesBaseline] = useState(notes);
  const [confirmed, setConfirmed] = useState(false);
  const [placementSaving, setPlacementSaving] = useState(false);
  const [placementFeedback, setPlacementFeedback] = useState<{
    error: boolean;
    text: string;
  } | null>(null);
  const [placementKey, setPlacementKey] = useState(editor.requestKey);
  const [expectedDraftId, setExpectedDraftId] = useState(editor.expectedDraftId);
  const [draft, setDraft] = useState(data.layoutDecoration ?? defaultLayoutDecoration);
  const [baseline, setBaseline] = useState(draft);
  const [version, setVersion] = useState(decorationVersion);
  const [kind, setKind] = useState<PlacedLayoutAsset['kind']>('tree');
  const [selectedId, setSelectedId] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const [drawing, setDrawing] = useState<{ kind: 'road' | 'trees'; points: Point[] } | null>(null);
  const [treeCount, setTreeCount] = useState(8);
  const selected = draft.placed.find((asset) => asset.id === selectedId);
  const dirty = draft !== baseline;
  const placementDirty =
    JSON.stringify(transform) !== JSON.stringify(placementBaseline) || notes !== notesBaseline;
  useEffect(() => {
    if (!dirty && !placementDirty) return;
    const protect = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty, placementDirty]);

  function adjust(next: PlacementTransform) {
    try {
      placeLayout(editor.layout, next);
      setTransform(next);
      setConfirmed(false);
      setPlacementFeedback(null);
    } catch {
      setPlacementFeedback({
        error: true,
        text: 'Keep the layout within the supported map area and span.',
      });
    }
  }
  function locate(point: { latitude: number; longitude: number }) {
    const next = {
      ...point,
      rotation: transform?.rotation ?? 0,
      span_metres: transform?.span_metres ?? 200,
    };
    adjust(next);
    setPickingPin(false);
    setImageryLocation(next);
  }
  async function savePlacement() {
    if (!transform || !confirmed || placementSaving) return;
    setPlacementSaving(true);
    const form = new FormData();
    form.set('project_id', data.project.id);
    form.set('revision_id', data.revision.id);
    form.set('request_key', placementKey);
    form.set('expected_draft', expectedDraftId ?? '');
    form.set(
      'evidence',
      JSON.stringify({
        format: 'apexplot-visual-placement-v1',
        source: 'operator_visual',
        approximate: true,
        transform,
        phase_note: notes,
        confirmed,
      }),
    );
    try {
      const result = await saveVisualPlacement({ status: 'idle', message: '' }, form);
      setPlacementFeedback({ error: result.status !== 'success', text: result.message });
      if (result.status === 'success' && result.savedId) {
        setExpectedDraftId(result.savedId);
        setPlacementKey(crypto.randomUUID());
        setPlacementBaseline(transform);
        setNotesBaseline(notes);
        router.refresh();
      }
    } catch {
      setPlacementFeedback({
        error: true,
        text: 'Could not save the layout placement. Try again.',
      });
    } finally {
      setPlacementSaving(false);
    }
  }

  function changeAsset(id: string, values: Partial<PlacedLayoutAsset>) {
    setFeedback(null);
    setDraft((state) => ({
      ...state,
      placed: state.placed.map((asset) => (asset.id === id ? { ...asset, ...values } : asset)),
    }));
  }
  const assetStartRing =
    data.features.find((feature) => feature.kind === 'road')?.ring ?? data.plots[0]?.ring;
  function addAsset() {
    if (!assetStartRing || draft.placed.length >= 60 || saving) return;
    const [x, y] = polygonCentroid(assetStartRing);
    const id = crypto.randomUUID();
    setFeedback(null);
    setSelectedId(id);
    setDraft((state) => ({
      ...state,
      placed: [...state.placed, { id, kind, x, y, rotation: 0, scale: 1 }],
    }));
  }
  function addDrawingPoint(point: Point) {
    setDrawing((current) => {
      if (!current || current.points.length >= (current.kind === 'road' ? 24 : 2))
        return current;
      const last = current.points.at(-1);
      if (last && last[0] === point[0] && last[1] === point[1]) return current;
      return { ...current, points: [...current.points, point] };
    });
  }
  function finishDrawing() {
    if (!drawing || drawing.points.length < 2) return;
    const roads = data.features.filter(({ kind }) => kind === 'road').map(({ ring }) => ring);
    if (drawing.kind === 'road') {
      if (!roadMarkingFits(drawing.points, roads)) {
        setFeedback({ error: true, text: 'Keep the whole marking inside one road polygon.' });
        return;
      }
      const marking = { id: crypto.randomUUID(), points: drawing.points };
      setDraft((state) => ({ ...state, roadMarkings: [...(state.roadMarkings ?? []), marking] }));
      setFeedback({ error: false, text: 'Marking added. Save assets to keep it.' });
    } else {
      const [start, end] = drawing.points;
      const { minX, minY, width, height, longest } = layoutExtent(editor.layout);
      const margin = longest * 0.15;
      if ([start, end].some(([x, y]) =>
        x < minX - margin || x > minX + width + margin ||
        y < minY - margin || y > minY + height + margin,
      )) {
        setFeedback({ error: true, text: 'Keep the tree row on or near the layout.' });
        return;
      }
      const points = treeRowPoints(start, end, treeCount, [...roads, ...data.plots.map(({ ring }) => ring)]);
      const positions = points.filter(([x, y]) =>
        !draft.placed.some((asset) => asset.x === x && asset.y === y),
      );
      if (!positions.length || positions.length + draft.placed.length > 60) {
        setFeedback({ error: true, text: 'Draw the row outside plots and roads. A layout can hold up to 60 placed assets.' });
        return;
      }
      const trees = positions.map(([x, y]): PlacedLayoutAsset => ({
        id: crypto.randomUUID(), kind: 'tree', x, y, rotation: 0, scale: 1,
      }));
      setDraft((state) => ({ ...state, placed: [...state.placed, ...trees] }));
      setFeedback({ error: false, text: `${trees.length} trees added.${trees.length < treeCount ? ' Occupied positions were skipped.' : ''} Save assets to keep them.` });
    }
    setDrawing(null);
  }
  async function save() {
    const changes = draft;
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveLayoutDecoration(
        data.project.id,
        data.revision.id,
        version,
        changes,
      );
      if ('error' in result) {
        setFeedback({ error: true, text: result.error });
        return;
      }
      setVersion(result.version);
      setBaseline(changes);
      setFeedback({ error: false, text: 'Saved to this layout revision.' });
    } catch {
      setFeedback({ error: true, text: 'Could not save the asset layout. Try again.' });
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <BuyerViewer
        key={JSON.stringify(
          imageryLocation && [imageryLocation.latitude, imageryLocation.longitude],
        )}
        data={data}
        mapAccess={
          imageryLocation && editor.configured
            ? { placement: imageryLocation, budget: mapBudget }
            : mapAccess
        }
        decoration={draft}
        onPlacementPin={
          panel === 'placement' && pickingPin && !placementSaving && transform
            ? ([longitude, latitude]) => {
                adjust({ ...transform, latitude, longitude });
                setPickingPin(false);
              }
            : undefined
        }
        assetSelection={
          panel === 'assets'
            ? {
                selectedId,
                onSelect: setSelectedId,
                onMove: saving || drawing ? undefined : (id, [x, y]) => changeAsset(id, { x, y }),
                drawing: drawing ? { points: drawing.points, onPoint: addDrawingPoint } : undefined,
              }
            : undefined
        }
        placementEdit={
          panel === 'placement' && transform
            ? {
                transform,
                opacity: opacity / 100,
                showNaturalImagery: true,
                onMove: placementSaving ? undefined : adjust,
              }
            : transform
              ? { transform }
              : undefined
        }
      />
      <aside className={styles.tools} aria-label="Admin layout tools">
        <button
          type="button"
          aria-expanded={panel === 'placement'}
          onClick={() => {
            setPickingPin(false);
            setDrawing(null);
            setPanel(panel === 'placement' ? null : 'placement');
          }}
        >
          <MapPin size={17} /> Adjust layout
        </button>
        <button
          type="button"
          aria-expanded={panel === 'assets'}
          onClick={() => {
            setDrawing(null);
            setPanel(panel === 'assets' ? null : 'assets');
          }}
        >
          <Plus size={17} /> Asset library
        </button>
      </aside>
      {panel === 'assets' && (
        <section className={styles.assets} aria-label="Layout asset library">
          <header>
            <h2>Asset library</h2>
            <button
              type="button"
              aria-label="Close asset library"
              onClick={() => {
                setDrawing(null);
                setPanel(null);
              }}
            >
              <X size={18} />
            </button>
          </header>
          {decorationUnavailable && (
            <p>
              You can preview asset edits here. Saving requires the Supabase asset library
              migration.
            </p>
          )}
          <fieldset disabled={saving}>
            {drawing ? (
              <>
                <p>{drawing.kind === 'road'
                  ? 'Click along the road where the dashed line should go. Add a point at each bend.'
                  : 'Click the start and end of the tree row. Trees are spaced evenly between them.'}</p>
                {drawing.kind === 'trees' && (
                  <label>
                    Number of trees
                    <select value={treeCount} onChange={(event) => setTreeCount(Number(event.target.value))}>
                      {Array.from({ length: 29 }, (_, i) => i + 2).map((count) =>
                        <option key={count} value={count}>{count}</option>,
                      )}
                    </select>
                  </label>
                )}
                <p>{drawing.points.length} points placed</p>
                <div className={styles.row}>
                  <button type="button" disabled={!drawing.points.length}
                    onClick={() => setDrawing({ ...drawing, points: drawing.points.slice(0, -1) })}>
                    Undo point
                  </button>
                  <button type="button" onClick={() => { setDrawing(null); setFeedback(null); }}>Cancel</button>
                </div>
                <button type="button" disabled={drawing.points.length < 2} onClick={finishDrawing}>
                  {drawing.kind === 'road' ? 'Add marking' : 'Add tree row'}
                </button>
              </>
            ) : (
              <>
                <button type="button" disabled={!data.features.some(({ kind }) => kind === 'road') ||
                  (draft.roadMarkings?.length ?? 0) >= 24}
                  onClick={() => { setFeedback(null); setDrawing({ kind: 'road', points: [] }); }}>
                  Draw road marking
                </button>
                <label className={styles.check}>
                  <input type="checkbox" checked={draft.automaticRoadMarkings !== false}
                    onChange={(event) => {
                      const automaticRoadMarkings = event.target.checked;
                      setDraft((state) => ({ ...state, automaticRoadMarkings }));
                    }} />
                  Automatic road markings
                </label>
                {Boolean(draft.roadMarkings?.length) && draft.automaticRoadMarkings !== false && (
                  <p>Turn off automatic road markings to show only the lines you draw.</p>
                )}
                {draft.roadMarkings?.map((line, i) => (
                  <div className={styles.row} key={line.id}>
                    <span>Marking {i + 1}</span>
                    <button type="button" aria-label={`Remove marking ${i + 1}`}
                      onClick={() => setDraft((state) => ({
                        ...state, roadMarkings: state.roadMarkings?.filter(({ id }) => id !== line.id),
                      }))}>
                      Remove
                    </button>
                  </div>
                ))}
                <button type="button" disabled={draft.placed.length > 58}
                  onClick={() => { setFeedback(null); setDrawing({ kind: 'trees', points: [] }); }}>
                  Draw tree row
                </button>
              </>
            )}
            {!drawing && <>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={draft.automaticTrees}
                onChange={(event) => {
                  const automaticTrees = event.target.checked;
                  setFeedback(null);
                  setDraft((state) => ({ ...state, automaticTrees }));
                }}
              />
              Automatic roadside trees
            </label>
            <label>
              Asset type
              <select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
                {Object.entries(layoutAssetCatalog).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!assetStartRing || draft.placed.length >= 60}
              onClick={addAsset}
            >
              Add to map
            </button>
            {draft.placed.length > 0 && (
              <label>
                Placed asset
                <select
                  value={selectedId}
                  onChange={(event) => {
                    setSelectedId(event.target.value);
                  }}
                >
                  <option value="">Choose an asset</option>
                  {draft.placed.map((asset, index) => (
                    <option key={asset.id} value={asset.id}>
                      {layoutAssetCatalog[asset.kind]} {index + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected && (
              <>
                <label>
                  Rotation ({selected.rotation}°)
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="5"
                    value={selected.rotation}
                    onChange={(event) =>
                      changeAsset(selected.id, { rotation: Number(event.target.value) })
                    }
                  />
                </label>
                <label>
                  Size ({selected.scale}×)
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.05"
                    value={selected.scale}
                    onChange={(event) =>
                      changeAsset(selected.id, { scale: Number(event.target.value) })
                    }
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId('');
                    setFeedback(null);
                    setDraft((state) => ({
                      ...state,
                      placed: state.placed.filter(({ id }) => id !== selected.id),
                    }));
                  }}
                >
                  Remove
                </button>
              </>
            )}
            <p>Drag an asset marker to move it.</p>
            </>}
            <button
              type="button"
              className={styles.save}
              disabled={!dirty || decorationUnavailable || Boolean(drawing)}
              onClick={save}
            >
              {saving ? 'Saving…' : 'Save assets'}
            </button>
          </fieldset>
          {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        </section>
      )}
      {panel === 'placement' && (
        <BuyerPlacementPanel
          transform={transform}
          opacity={opacity}
          notes={notes}
          confirmed={confirmed}
          configured={editor.configured}
          budget={mapBudget}
          initialFocus={editor.initialFocus}
          pending={placementSaving}
          feedback={placementFeedback}
          pickingPin={pickingPin}
          onClose={() => {
            setPickingPin(false);
            setPanel(null);
          }}
          onLocate={locate}
          onTogglePin={() => {
            if (!transform && editor.initialFocus) locate(editor.initialFocus);
            setPickingPin(!pickingPin);
          }}
          onBudget={setMapBudget}
          onMove={adjust}
          onOpacity={setOpacity}
          onNotes={(value) => {
            setNotes(value);
            setConfirmed(false);
          }}
          onConfirm={setConfirmed}
          onSave={savePlacement}
        />
      )}
    </>
  );
}
