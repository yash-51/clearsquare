import styles from '@/features/viewer/viewer.module.css';
export default function PreviewLoading() {
  return (
    <main className={`${styles.viewer} ${styles.previewState}`} role="status">
      <h1>Opening project preview…</h1>
      <p>Loading your project and prepared layout.</p>
    </main>
  );
}
