'use client';

import Link from 'next/link';
import styles from '../workspace.module.css';

export function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section className={`${styles.root} ${styles.errorPage}`} role="alert">
      <h1>We couldn’t load this page</h1>
      <p>Your workspace may be temporarily unavailable. Try again, or return to sign in.</p>
      <button onClick={reset} className={styles.primaryButton}>
        Try again
      </button>
      <Link href="/login" className={styles.backLink}>
        Return to sign in
      </Link>
    </section>
  );
}
