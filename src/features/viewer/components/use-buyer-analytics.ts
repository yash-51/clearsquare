'use client';

import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';
import { useCallback, useEffect, useRef } from 'react';
import type { BuyerAnalyticsStep } from '../buyer-analytics';
import type { ViewerData } from '../model';

function tabVisitKey(publicId: string) {
  const key = `clearsquare:buyer-visit:${publicId}`;
  const id = crypto.randomUUID();
  try {
    const previous = sessionStorage.getItem(key);
    if (previous) return previous;
    sessionStorage.setItem(key, id);
  } catch {
    // The viewer can measure this page load when tab storage is unavailable.
  }
  return id;
}

export function useBuyerAnalytics(publication: ViewerData['publication']) {
  const publicId = publication?.publicId;
  const edition = publication?.editionId;
  const visit = useRef<{ publicId: string; key: string; steps: Set<BuyerAnalyticsStep> }>(null);

  const record = useCallback(
    (step: BuyerAnalyticsStep, reference?: string) => {
      if (!publicId || !edition || window.location.origin !== PUBLIC_SITE_ORIGIN) return;
      if (visit.current?.publicId !== publicId) {
        visit.current = { publicId, key: tabVisitKey(publicId), steps: new Set() };
      }
      const { key, steps } = visit.current;
      if (steps.has(step)) return;
      steps.add(step);
      void fetch(`/p/${publicId}/analytics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step, edition, visit: key, reference }),
        keepalive: true,
      })
        .then((response) => {
          if (!response.ok) steps.delete(step);
        })
        .catch(() => steps.delete(step));
    },
    [publicId, edition],
  );

  useEffect(() => {
    record('map_viewed');
  }, [record]);
  return record;
}
