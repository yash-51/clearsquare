'use client';

import { useEffect, useState } from 'react';

const preferenceKey = 'clearsquare:local-preview:layout-only';

export function useLocalLayoutOnly() {
  const [layoutOnly, setLayoutOnly] = useState<boolean | null>(null);

  useEffect(() => {
    function readPreference() {
      try {
        setLayoutOnly(localStorage.getItem(preferenceKey) === '1');
      } catch {
        setLayoutOnly(false);
      }
    }

    function onStorage(event: StorageEvent) {
      if (event.key === preferenceKey || event.key === null) readPreference();
    }

    window.addEventListener('storage', onStorage);
    readPreference();
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function savePreference(next: boolean) {
    setLayoutOnly(next);
    try {
      localStorage.setItem(preferenceKey, next ? '1' : '0');
    } catch {
      // Keep the current setting in memory if browser storage is unavailable.
    }
  }

  return [layoutOnly, savePreference] as const;
}
