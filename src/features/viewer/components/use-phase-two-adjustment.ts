import { useEffect, useState } from 'react';
import type { PlacementTransform } from '@/features/alignment/visual-model';
import { defaultPhaseTwoPlacement } from '../crystal-city-phase-two';
import { phaseTwoTransformSchema, type PhaseTwoPlacement } from '../phase-two-placement';
import { savePhaseTwoPlacement } from '../phase-two-placement-action';
import type { ViewerData } from '../model';

const storageKey = 'clearsquare:crystal-city:phase-2-placement';

export function usePhaseTwoAdjustment({
  supported,
  canEdit,
  published,
  publication,
}: {
  supported: boolean;
  canEdit: boolean;
  published?: PhaseTwoPlacement;
  publication?: ViewerData['publication'];
}) {
  const local = process.env.NODE_ENV === 'development';
  const enabled = supported && canEdit;
  const [browserPlacement, setBrowserPlacement] = useState<PlacementTransform>();
  const [savedPlacement, setSavedPlacement] = useState<PhaseTwoPlacement>();
  const [draft, setDraft] = useState<PlacementTransform>();
  const [opacity, setOpacity] = useState(45);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const livePlacement = savedPlacement ?? published;
  const saved = supported
    ? ((local ? browserPlacement : undefined) ?? livePlacement?.transform)
    : undefined;

  useEffect(() => {
    if (!supported || !local) return;
    function readPlacement(event?: StorageEvent) {
      if (event && event.key !== storageKey && event.key !== null) return;
      try {
        const parsed = phaseTwoTransformSchema.safeParse(
          JSON.parse(window.localStorage.getItem(storageKey) ?? 'null'),
        );
        setBrowserPlacement(parsed.success ? parsed.data : undefined);
      } catch {
        setBrowserPlacement(undefined);
      }
    }
    readPlacement();
    window.addEventListener('storage', readPlacement);
    return () => window.removeEventListener('storage', readPlacement);
  }, [supported, local]);

  function start() {
    const placement = saved ?? defaultPhaseTwoPlacement;
    setDraft(placement);
    setOpacity(45);
    setNotice('');
    return placement;
  }

  async function save() {
    if (!draft || !enabled || pending) return;
    const parsed = phaseTwoTransformSchema.safeParse(draft);
    if (!parsed.success) {
      setNotice('Keep Phase 2 inside the Crystal City map.');
      return;
    }
    if (!local) {
      if (!publication) return;
      setPending(true);
      try {
        const result = await savePhaseTwoPlacement({
          ...publication,
          version: livePlacement?.version ?? 0,
          transform: parsed.data,
        });
        if ('placement' in result && result.placement) {
          setSavedPlacement(result.placement);
          setDraft(undefined);
          setNotice('Live map updated.');
        } else {
          setNotice(result.error ?? 'The placement could not be saved.');
        }
      } catch {
        setNotice('The placement could not be saved. Your draft is still open.');
      } finally {
        setPending(false);
      }
      return;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(parsed.data));
      setBrowserPlacement(parsed.data);
      setDraft(undefined);
      setNotice('Placement saved. The local buyer map in this browser now uses it.');
    } catch {
      setNotice('Browser storage is unavailable. Copy placement to keep a record.');
    }
  }

  async function copy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(draft, null, 2));
      setNotice('Placement copied.');
    } catch {
      setNotice('Chrome could not copy the placement.');
    }
  }

  return {
    enabled,
    saved,
    draft: enabled ? draft : undefined,
    opacity,
    notice,
    local,
    pending,
    start,
    save,
    copy,
    setDraft,
    setOpacity,
    cancel: () => {
      setDraft(undefined);
      setNotice('');
    },
  };
}
