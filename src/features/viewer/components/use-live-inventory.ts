'use client';
import { useEffect, useRef, useState } from 'react';
import type { ViewerData } from '../model';
import { inventorySnapshotSchema, mergeInventory } from '../live-inventory-model';
import { createInventoryPoller } from '../inventory-poller';

export function useLiveInventory(initial: ViewerData) {
  const [data, setData] = useState(initial);
  const [checkedAt, setCheckedAt] = useState(initial.inventoryCheckedAt ?? null);
  const [state, setState] = useState<'current' | 'offline' | 'error' | 'signed_out'>('current');
  const retry = useRef(() => {});
  useEffect(() => {
    if (initial.sampleInventory) return;
    let mounted = true;
    let version: string | null = null;
    let poller: ReturnType<typeof createInventoryPoller>;
    poller = createInventoryPoller({
      request: async (signal) => {
        const response = await fetch(
          initial.publication
            ? `/p/${initial.publication.publicId}/inventory?edition=${initial.publication.editionId}`
            : `/preview/projects/${initial.project.id}/${initial.revision.id}/inventory`,
          {
            cache: 'no-store',
            signal,
            credentials: 'same-origin',
            headers: version ? { 'X-Inventory-Version': version } : undefined,
          },
        );
        if (response.status === 401 || response.status === 403 || response.status === 410) {
          if (mounted) setState('signed_out');
          poller.pause();
          return;
        }
        if (!response.ok) throw new Error('Inventory unavailable');
        if (response.status === 204) {
          const checked = inventorySnapshotSchema.shape.checked_at.parse(
            response.headers.get('X-Inventory-Checked-At'),
          );
          if (!mounted || signal.aborted || document.hidden || !navigator.onLine) return;
          setCheckedAt(checked);
          setState('current');
          return;
        }
        const snapshot = inventorySnapshotSchema.parse(await response.json());
        // Validate before announcing success, and ignore a response arriving after a pause.
        if (!mounted || signal.aborted || document.hidden || !navigator.onLine) return;
        mergeInventory(initial, snapshot);
        setData((previous) => mergeInventory(previous, snapshot));
        version = response.headers.get('X-Inventory-Version');
        setCheckedAt(snapshot.checked_at);
        setState('current');
      },
      onError: () => {
        if (mounted) setState(navigator.onLine ? 'error' : 'offline');
      },
    });
    const sync = () => {
      if (!navigator.onLine) setState('offline');
      if (document.hidden || !navigator.onLine) poller.pause();
      else poller.start(true);
    };
    if (!navigator.onLine) setState('offline');
    if (!document.hidden && navigator.onLine) poller.start(false);
    retry.current = () => poller.retry();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      mounted = false;
      poller.stop();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, [initial]);
  return { data, checkedAt, state, retry: () => retry.current() };
}
