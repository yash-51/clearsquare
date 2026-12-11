'use client';

import { useActionState, useState } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';
import type { PlotGeometry } from '@/lib/supabase/database.types';
import { maxPlotDimensionsLength } from './dimensions';
import { savePlotDimensions } from './dimensions-action';

export function PlotDimensionsForm({ plot }: { plot: PlotGeometry }) {
  const saved = plot.source_dimensions ?? '';
  const [dimensions, setDimensions] = useState(saved);
  const [state, action, pending] = useActionState(savePlotDimensions, INITIAL_FORM_STATE);

  return (
    <form className={styles.form} action={action}>
      <input type="hidden" name="target_project" value={plot.project_id} />
      <input type="hidden" name="target_revision" value={plot.layout_revision_id} />
      <input type="hidden" name="target_plot" value={plot.plot_id} />
      <input type="hidden" name="expected_dimensions" value={saved} />
      <label className={styles.field}>
        Plot dimensions
        <input
          name="dimensions"
          value={dimensions}
          onChange={(event) => setDimensions(event.target.value)}
          maxLength={maxPlotDimensionsLength}
          readOnly={pending}
          aria-describedby="plot-dimensions-help"
          placeholder="36 ft × 25 ft"
        />
      </label>
      <p id="plot-dimensions-help" className={styles.help}>
        Use the source plan and include units. For irregular plots, label each side. Clear the field
        to remove the measurements from the next publication.
      </p>
      <button className={styles.primaryButton} disabled={pending || dimensions.trim() === saved}>
        {pending ? 'Saving…' : 'Save dimensions'}
      </button>
      {state.message && (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? styles.error : styles.help}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
