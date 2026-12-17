'use client';

import styles from '@/features/dashboard/workspace.module.css';
import { useLocalLayoutOnly } from '@/features/viewer/components/use-local-layout-only';

export function LocalPreviewControl() {
  const [layoutOnly, setLayoutOnly] = useLocalLayoutOnly();

  return (
    <section className={styles.panel}>
      <h2>Local preview</h2>
      <label className={styles.checkField}>
        <input
          type="checkbox"
          checked={layoutOnly === true}
          disabled={layoutOnly === null}
          onChange={(event) => setLayoutOnly(event.target.checked)}
        />
        Layout only on this browser
      </label>
      <p>Applies to local project previews in this browser. Saves automatically.</p>
    </section>
  );
}
