'use client';

import { useActionState } from 'react';
import { createOrganisation, inviteMember } from '../actions';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';

export function CreateOrganisationForm() {
  const [state, action, pending] = useActionState(createOrganisation, INITIAL_FORM_STATE);
  return (
    <form action={action} className={styles.form}>
      <label className={styles.field}>
        Workspace name
        <input
          name="name"
          required
          minLength={2}
          maxLength={120}
          placeholder="Developer or company name"
        />
      </label>
      {state.message && (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? styles.error : styles.notice}
        >
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className={styles.primaryButton}>
        {pending ? 'Creating…' : 'Create workspace'}
      </button>
    </form>
  );
}

export function InviteMemberForm({
  organisations,
  isAdmin,
  deliveryConfigured,
}: {
  organisations: { id: string; name: string }[];
  isAdmin: boolean;
  deliveryConfigured: boolean;
}) {
  const [state, action, pending] = useActionState(inviteMember, INITIAL_FORM_STATE);
  return (
    <form action={action} className={styles.form}>
      <label className={styles.field}>
        Workspace
        <select name="organisationId" required defaultValue="">
          <option value="" disabled>
            Choose a workspace
          </option>
          {organisations.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="teammate@company.com"
        />
      </label>
      <label className={styles.field}>
        Role
        <select name="role" defaultValue="sales">
          <option value="sales">Sales member</option>
          {isAdmin && <option value="owner">Developer owner</option>}
        </select>
      </label>
      {state.message && (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? styles.error : styles.notice}
        >
          {state.message}
        </p>
      )}
      <button
        type="submit"
        className={styles.primaryButton}
        disabled={pending || organisations.length === 0 || !deliveryConfigured}
      >
        {pending ? 'Sending…' : 'Send invitation'}
      </button>
    </form>
  );
}
