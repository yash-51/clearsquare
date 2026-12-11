import Link from 'next/link';
import styles from '@/features/viewer/viewer.module.css';
export default function PreviewNotFound() {
  return (
    <main className={`${styles.viewer} ${styles.previewState}`}>
      <h1>Preview unavailable</h1>
      <p>A validated layout and project access are required to open this preview.</p>
      <Link className={styles.primary} href="/dashboard/projects">
        Return to projects
      </Link>
    </main>
  );
}
