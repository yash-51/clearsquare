import styles from '@/features/dashboard/workspace.module.css';
export default function Loading() {
  return (
    <div className={styles.emptyState} role="status">
      Loading your workspace…
    </div>
  );
}
