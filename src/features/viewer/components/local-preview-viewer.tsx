'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useLocalLayoutOnly } from './use-local-layout-only';
import BuyerViewer from './buyer-viewer';
import styles from './buyer-layout-studio.module.css';

export function LocalPreviewViewer({
  children,
  ...viewer
}: ComponentProps<typeof BuyerViewer> & { children?: ReactNode }) {
  const [layoutOnly, setLayoutOnly] = useLocalLayoutOnly();

  return (
    <>
      <BuyerViewer
        key={layoutOnly === false && viewer.mapAccess ? 'satellite' : 'layout'}
        {...viewer}
        mapAccess={layoutOnly === false ? viewer.mapAccess : null}
      />
      <div className={`${styles.tools} ${styles.localPreviewTools}`}>
        <button
          type="button"
          aria-pressed={layoutOnly === true}
          disabled={layoutOnly === null}
          onClick={() => setLayoutOnly(!layoutOnly)}
        >
          Local layout only: {layoutOnly ? 'On' : 'Off'}
        </button>
        {children}
      </div>
    </>
  );
}
