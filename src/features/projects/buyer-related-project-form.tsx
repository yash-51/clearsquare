'use client';

import { useActionState } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';
import { saveBuyerRelatedProject } from './actions';
import type { Project } from '@/lib/supabase/database.types';

export function BuyerRelatedProjectForm({
  project,
  choices,
}: {
  project: Project;
  choices: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(
    saveBuyerRelatedProject.bind(null, project.id, project.updated_at),
    INITIAL_FORM_STATE,
  );
  const selected = choices.some(({ id }) => id === project.buyer_related_project_id)
    ? project.buyer_related_project_id ?? ''
    : '';

  return (
    <form action={action} className={styles.form}>
      <section className={styles.panel}>
        <h2>More from the developer</h2>
        <label>
          Featured published project
          <select name="related_project" defaultValue={selected}>
            <option value="">None</option>
            {choices.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>
          Developer name
          <input
            name="developer_name"
            maxLength={100}
            defaultValue={project.buyer_developer_name ?? (project.id === '39fda00f-39c2-47a5-a77d-4c5b87b52d19' ? 'Shubhlaxmi Developers' : '')}
            placeholder={project.contact_name || 'Developer'}
          />
        </label>
        <p>The card opens the featured project’s buyer map. Choose None to hide it.</p>
        {state.message && <p role="alert" className={styles.error}>{state.message}</p>}
        <button className={styles.primaryButton} disabled={pending}>
          {pending ? 'Saving…' : 'Save featured project'}
        </button>
      </section>
    </form>
  );
}
