'use client';

import { useActionState, useId } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';
import { deleteProject } from './actions';

export function DeleteProjectForm({ id, name }: { id: string; name: string }) {
  const confirmationId = useId();
  const [state, action, pending] = useActionState(deleteProject.bind(null, id), INITIAL_FORM_STATE);

  return (
    <details className={styles.panel}>
      <summary>Delete project</summary>
      <p>
        Deleting this project is permanent. Its layouts, files, inventory, enquiries and analytics
        will be removed, and its buyer link will stop working.
      </p>
      <form action={action}>
        <div className={styles.field}>
          <label htmlFor={confirmationId}>Type “{name}” to confirm</label>
          <input
            id={confirmationId}
            name="confirmed_name"
            required
            maxLength={160}
            autoComplete="off"
          />
        </div>
        {state.status === 'error' && (
          <p className={styles.error} role="alert">{state.message}</p>
        )}
        <div className={styles.inlineAction}>
          <button className={styles.deleteProjectButton} disabled={pending}>
            {pending ? 'Deleting…' : 'Permanently delete project'}
          </button>
        </div>
      </form>
    </details>
  );
}
