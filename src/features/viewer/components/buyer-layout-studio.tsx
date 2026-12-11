'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Plus, X } from 'lucide-react';
import { polygonCentroid } from '@/lib/geometry';
import type { VisualPlacementEditor } from '@/features/alignment/visual-editor';
import { placeLayout, type PlacementTransform } from '@/features/alignment/visual-model';
import { saveVisualPlacement } from '@/features/alignment/visual-actions';
import BuyerViewer from './buyer-viewer';
import {
  defaultLayoutDecoration,
  layoutAssetCatalog,
  type PlacedLayoutAsset,
} from '../layout-decoration';
import { saveLayoutDecoration } from '../layout-decoration-action';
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
                onMove: saving ? undefined : (id, [x, y]) => changeAsset(id, { x, y }),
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
            setPanel(panel === 'placement' ? null : 'placement');
          }}
        >
          <MapPin size={17} /> Adjust layout
        </button>
        <button
          type="button"
          aria-expanded={panel === 'assets'}
          onClick={() => {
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
            <button
              type="button"
              className={styles.save}
              disabled={!dirty || decorationUnavailable}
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
