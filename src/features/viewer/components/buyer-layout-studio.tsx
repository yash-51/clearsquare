'use client';

import { useEffect, useState, type ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Plus } from 'lucide-react';
import type { VisualPlacementEditor } from '@/features/alignment/visual-editor';
import { placeLayout, type PlacementTransform } from '@/features/alignment/visual-model';
import { saveVisualPlacement } from '@/features/alignment/visual-actions';
import BuyerViewer from './buyer-viewer';
import { LayoutAssetPanel } from './layout-asset-panel';
import { useLayoutAssets } from './use-layout-assets';
import { BuyerPlacementPanel } from './buyer-placement-panel';
import styles from './buyer-layout-studio.module.css';

type PlacementEditor = ComponentProps<typeof VisualPlacementEditor>;

export function BuyerLayoutStudio({
  data,
  mapAccess,
  editor,
  imageryPaused,
  decorationVersion,
  decorationUnavailable,
}: {
  data: ComponentProps<typeof BuyerViewer>['data'];
  mapAccess: ComponentProps<typeof BuyerViewer>['mapAccess'];
  editor: PlacementEditor;
  imageryPaused: boolean;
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
  const assets = useLayoutAssets(data, editor.layout, decorationVersion, transform);
  const { dirty } = assets;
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

  function openPanel(next: typeof panel) {
    setPickingPin(false);
    if (panel === 'assets') assets.cancel();
    setPanel(panel === next ? null : next);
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
        decoration={assets.draft}
        onPlacementPin={
          panel === 'placement' && pickingPin && !placementSaving && transform
            ? ([longitude, latitude]) => {
                adjust({ ...transform, latitude, longitude });
                setPickingPin(false);
              }
            : undefined
        }
        assetSelection={panel === 'assets' ? assets.selection : undefined}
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
          onClick={() => openPanel('placement')}
        >
          <MapPin size={17} /> Adjust layout
        </button>
        <button
          type="button"
          aria-expanded={panel === 'assets'}
          onClick={() => openPanel('assets')}
        >
          <Plus size={17} /> Asset library
        </button>
      </aside>
      {panel === 'assets' && (
        <LayoutAssetPanel editor={assets} unavailable={decorationUnavailable} onClose={() => openPanel(null)} />
      )}
      {panel === 'placement' && (
        <BuyerPlacementPanel
          transform={transform}
          opacity={opacity}
          notes={notes}
          confirmed={confirmed}
          configured={editor.configured}
          imageryPaused={imageryPaused}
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
