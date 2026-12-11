'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import workspace from '@/features/dashboard/workspace.module.css';
import styles from './inventory-editor.module.css';

/** Escape dashboard CSS containment so mobile actions stay attached to the viewport. */
export function InventorySaveBar({ label, children }: { label: string; children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 850px)');
    const update = () => setTarget(media.matches ? document.body : null);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const content = (
    <aside className={styles.saveBar} aria-label={label}>
      {children}
    </aside>
  );
  return target
    ? createPortal(
        <div className={`${workspace.root} ${styles.manager} ${styles.barPortal}`}>{content}</div>,
        target,
      )
    : content;
}
