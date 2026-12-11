'use client';
import { useCallback, useRef, useState, useTransition } from 'react';
import { openSatellitePreview } from '../preview-actions';
import { focusSchema, type PreviewBudget, type SatelliteState } from '../preview-model';
import { canReusePreview } from '../preview-reuse';

/** Camera changes reuse the current geographic allowance and raster source, rather than remounting a map. */
export function useSatellitePreview(initialBudget: PreviewBudget | null, publicId?: string) {
  const [state, setState] = useState<SatelliteState>({ status: 'idle', message: '' });
  const [budget, setBudget] = useState(initialBudget);
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const [pending, startTransition] = useTransition();
  const opening = useRef(false);
  const unavailable = useRef(false);
  const markUnavailable = useCallback(() => {
    unavailable.current = true;
  }, []);
  function open(form: FormData) {
    // Synchronous lock also covers a second click before React renders the disabled state.
    if (opening.current) return;
    const target = focusSchema.safeParse({
      latitude: form.get('latitude'),
      longitude: form.get('longitude'),
    });
    if (
      String(form.get('latitude') ?? '').trim() &&
      String(form.get('longitude') ?? '').trim() &&
      target.success &&
      !unavailable.current &&
      budget?.enabled &&
      canReusePreview(state.preview, target.data.longitude, target.data.latitude)
    ) {
      setFocus([target.data.longitude, target.data.latitude]);
      setState((previous) => ({
        ...previous,
        status: 'success',
        message: 'Viewing the selected location in the current map session.',
      }));
      return;
    }
    opening.current = true;
    startTransition(async () => {
      try {
        const next: SatelliteState = publicId
          ? await fetch(`/p/${publicId}/map/session`, {
              method: 'POST',
              cache: 'no-store',
              credentials: 'same-origin',
            }).then(async (response) => {
              if (!response.ok) throw new Error('Map unavailable');
              return response.json();
            })
          : await openSatellitePreview(form);
        // Keep an existing map/unsaved placement available if opening another area fails.
        setState((previous) => ({ ...next, preview: next.preview ?? previous.preview }));
        if (next.budget) setBudget(next.budget);
        if (next.preview) {
          unavailable.current = false;
          setFocus(next.preview.center);
        }
      } catch {
        setState((previous) => ({
          ...previous,
          status: 'error',
          message: 'The map could not open. Check your connection and try again.',
        }));
      } finally {
        opening.current = false;
      }
    });
  }
  function reopen() {
    const centre = focus ?? state.preview?.center;
    if (!centre) return;
    unavailable.current = true;
    const form = new FormData();
    form.set('longitude', String(centre[0]));
    form.set('latitude', String(centre[1]));
    open(form);
  }
  return { state, open, pending, budget, setBudget, focus, markUnavailable, reopen };
}
