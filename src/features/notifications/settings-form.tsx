'use client';
import { useActionState } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import { saveNotificationSettings, retryNotifications } from './actions';
import styles from '@/features/dashboard/workspace.module.css';
export function NotificationSettings({
  projectId,
  email,
  configured,
}: {
  projectId: string;
  email: string;
  configured: boolean;
}) {
  const [state, action, pending] = useActionState(saveNotificationSettings, INITIAL_FORM_STATE);
  return (
    <section className={styles.panel}>
      <h2>New-enquiry notifications</h2>
      <p>
        This address is private to the project team. Emails link to the signed-in dashboard; buyer
        contact details stay there.
      </p>
      <form action={action} className={styles.form}>
        <input type="hidden" name="project_id" value={projectId} />
        <label className={styles.field}>
          Project-team notification email
          <input
            name="recipient"
            type="email"
            maxLength={254}
            defaultValue={email}
            placeholder="Configure later"
            disabled={pending}
          />
        </label>
        <p className={styles.help}>
          {configured
            ? 'Email service configured.'
            : 'Email service not configured. Leads are saved and notifications stay queued.'}
        </p>
        <button className={styles.primaryButton} disabled={pending}>
          {pending ? 'Saving…' : 'Save notification email'}
        </button>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </section>
  );
}
export function NotificationQueue({
  projectId,
  counts,
  configured,
}: {
  projectId: string;
  counts: Record<string, number>;
  configured: boolean;
}) {
  const [state, action, pending] = useActionState(retryNotifications, INITIAL_FORM_STATE);
  return (
    <section className={styles.panel}>
      <h2>Team notifications</h2>
      <p>
        Queued: {counts.queued ?? 0} · Retrying: {(counts.retry ?? 0) + (counts.sending ?? 0)} ·
        Provider accepted: {counts.accepted ?? 0} · Needs review: {counts.needs_review ?? 0}
      </p>
      <p className={styles.help}>
        {configured
          ? 'Provider acceptance is not confirmation that an email reached the inbox.'
          : 'Configure the email service and project recipient to send queued notifications.'}{' '}
        Uncertain attempts older than 23 hours need provider review before resending.
      </p>
      <form action={action}>
        <input type="hidden" name="project_id" value={projectId} />
        <button className={styles.secondaryButton} disabled={pending}>
          {pending ? 'Processing…' : 'Process due notifications'}
        </button>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </section>
  );
}
