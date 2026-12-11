'use client';
import Link from 'next/link';
import styles from '@/features/viewer/viewer.module.css';
export default function PreviewError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className={`${styles.viewer} ${styles.previewState}`}>
      <h1>Preview could not be loaded</h1>
      <p>Check your connection and try again.</p>
      <button className={styles.primary} onClick={retry}>
        Try again
      </button>
      <Link href="/dashboard/projects">Return to projects</Link>
    </main>
  );
}
