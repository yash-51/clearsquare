'use client';

import { useActionState } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';
import type { Project } from '@/lib/supabase/database.types';
import { saveProjectControls } from './actions';

export function ProjectControlsForm({ project }: { project: Project }) {
  const [state, action, pending] = useActionState(
    saveProjectControls.bind(null, project.id, project.updated_at),
    INITIAL_FORM_STATE,
  );

  return (
    <form action={action} className={styles.form}>
      <section className={styles.panel}>
        <h2>Buyer map visibility</h2>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="buyer_show_status"
            defaultChecked={project.buyer_show_status}
          />
          Show availability and status filters
        </label>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="buyer_show_enquiries"
            defaultChecked={project.buyer_show_enquiries}
          />
          Show enquiry buttons and form
        </label>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="buyer_show_intro_animation"
            defaultChecked={project.buyer_show_intro_animation}
          />
          Play the title and zoom animation
        </label>
      </section>
      <section className={styles.panel}>
        <h2>Map testing</h2>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="map_disabled_for_testing"
            defaultChecked={project.map_disabled_for_testing}
          />
          Disable satellite imagery for testing
        </label>
        <p>
          Buyers and workspace users can still explore the layout. Satellite tiles stay off for
          this project until you enable imagery again.
        </p>
      </section>
      {state.message && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      <div className={styles.formActions}>
        <button className={styles.primaryButton} disabled={pending}>
          {pending ? 'Saving…' : 'Save controls'}
        </button>
      </div>
    </form>
  );
}
