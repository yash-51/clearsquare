'use client';

import { useActionState } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import { checkGoogleConnection } from '../actions';
import styles from '@/features/dashboard/workspace.module.css';

export function ConnectionCheck({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(checkGoogleConnection, INITIAL_FORM_STATE);
  return (
    <form action={action} className={styles.form}>
      <p className={styles.help}>
        {configured ? 'A server key is configured.' : 'The server key is not configured yet.'} This
        check requests a satellite session only. It does not load tiles or place a layout.
      </p>
      {state.message && (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? styles.error : styles.notice}
        >
          {state.message}
        </p>
      )}
      <button className={styles.primaryButton} type="submit" disabled={!configured || pending}>
        {pending ? 'Checking…' : 'Check Google connection'}
      </button>
    </form>
  );
}
