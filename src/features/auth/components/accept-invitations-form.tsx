'use client';

import { useActionState } from 'react';
import { acceptInvitations } from '../actions';
import { INITIAL_FORM_STATE } from '../validation';
import styles from '@/features/dashboard/workspace.module.css';

export function AcceptInvitationsForm() {
  const [state, action, pending] = useActionState(acceptInvitations, INITIAL_FORM_STATE);
  return (
    <form action={action} className={styles.invitationCheck}>
      <div className={styles.inlineAction}>
        <span>Recently invited to a workspace?</span>
        <button type="submit" disabled={pending}>
          {pending ? 'Checking invitations…' : 'Check invitations'}
        </button>
      </div>
      {state.message && (
        <p
          className={state.status === 'error' ? styles.error : styles.notice}
          role={state.status === 'error' ? 'alert' : 'status'}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
