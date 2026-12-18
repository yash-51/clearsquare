'use client';

import { useActionState, type ReactNode } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';
import type { Project } from '@/lib/supabase/database.types';
import { saveProjectControls } from './actions';

export function ProjectControlsForm({
  project,
  children,
}: {
  project: Project;
  children?: ReactNode;
}) {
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
          Show enquiry form
        </label>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="buyer_show_about"
            defaultChecked={project.buyer_show_about !== false}
          />
          Show About the project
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
        <h2>Project satellite imagery</h2>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="map_disabled_for_testing"
            defaultChecked={project.map_disabled_for_testing}
          />
          Disable satellite imagery for everyone
        </label>
        <p>
          Applies to the live buyer map and workspace previews. The illustrated layout stays
          available.
        </p>
      </section>
      {state.message && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      {children}
      <div className={styles.formActions}>
        <p>Saved project controls apply to the live buyer map on reload. No republish needed.</p>
        <button className={styles.primaryButton} disabled={pending}>
          {pending ? 'Saving…' : 'Save controls'}
        </button>
      </div>
    </form>
  );
}
