'use client';

import { useLinkStatus } from 'next/link';
import styles from './navigation-hint.module.css';

/** A reserved icon slot avoids shifting the label when a navigation starts. */
export function NavigationHint() {
  const { pending } = useLinkStatus();
  return (
    <>
      <span aria-hidden="true" className={styles.hint} data-pending={pending || undefined} />
      <span className={styles.srOnly} role="status">
        {pending ? 'Opening section…' : ''}
      </span>
    </>
  );
}
