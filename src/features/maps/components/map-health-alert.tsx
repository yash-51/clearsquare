import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import styles from './map-health.module.css';

export function MapHealthAlert({ affected, link = true }: { affected: number; link?: boolean }) {
  if (!affected) return null;
  return (
    <aside className={styles.alert} role="status">
      <TriangleAlert size={19} aria-hidden="true" />
      <span>
        {affected === 1 ? '1 project had' : `${affected} projects had`} satellite issues in the past
        hour.
      </span>
      {link && <Link href="/dashboard/map-health">View map health</Link>}
    </aside>
  );
}
