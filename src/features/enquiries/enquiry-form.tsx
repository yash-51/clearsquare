'use client';
import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { submitEnquiry, submitPublicEnquiry } from './actions';
import type { EnquiryFormState } from './model';
import styles from './enquiries.module.css';
const initial: EnquiryFormState = { status: 'idle', message: '' };
export function EnquiryForm({
  publication,
  projectId,
  revisionId,
  plotId,
  teamName,
  plotSelection,
  onSaved,
}: {
  publication?: { publicId: string; editionId: string };
  projectId: string;
  revisionId: string;
  plotId: string | null;
  teamName: string;
  plotSelection?: (disabled: boolean) => ReactNode;
  onSaved: (reference?: string) => void;
}) {
  const [fields, setFields] = useState({
    name: '',
    phone: '',
  });
  const contactPermissionId = useId();
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const [state, action, pending] = useActionState(
    async (previous: EnquiryFormState, form: FormData) => {
      // Retain the request identity across an uncertain result, without storing contact data on disk.
      const payload = JSON.stringify(Object.fromEntries(form));
      if (!attempt.current || attempt.current.payload !== payload)
        attempt.current = { payload, key: crypto.randomUUID() };
      form.set('request_key', attempt.current.key);
      try {
        return await (publication ? submitPublicEnquiry : submitEnquiry)(previous, form);
      } catch {
        return {
          status: 'error',
          message:
            'Connection interrupted. Your details are still here. Retry to confirm the enquiry.',
        } as EnquiryFormState;
      }
    },
    initial,
  );
  useEffect(() => {
    if (state.status === 'success') onSaved(state.reference);
  }, [state.status, state.reference, onSaved]);
  if (state.status === 'success')
    return (
      <section className={styles.success} role="status">
        <CheckCircle2 size={32} />
        <h3>Enquiry received</h3>
        <p>{state.message}</p>
        <small>
          Reference {state.reference?.slice(0, 8).toUpperCase()} · This does not reserve a plot.
        </small>
      </section>
    );
  return (
    <form action={action} className={styles.form} aria-busy={pending}>
      {plotSelection?.(pending)}
      {publication && (
        <>
          <input type="hidden" name="public_id" value={publication.publicId} />
          <input type="hidden" name="edition_id" value={publication.editionId} />
          <label style={{ position: 'absolute', left: -10000 }} aria-hidden="true">
            Leave empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </>
      )}
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="revision_id" value={revisionId} />
      <input type="hidden" name="plot_id" value={plotId ?? ''} />
      <label>
        Your name
        <input
          value={fields.name}
          onChange={(e) => setFields((previous) => ({ ...previous, name: e.target.value }))}
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          disabled={pending}
        />
      </label>
      <label>
        Phone number
        <input
          value={fields.phone}
          onChange={(e) => setFields((previous) => ({ ...previous, phone: e.target.value }))}
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          maxLength={25}
          placeholder="+91"
          disabled={pending}
        />
        <small>For numbers outside India, include the country code.</small>
      </label>
      {state.message && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      <small id={contactPermissionId}>
        By sending, you agree that {teamName || 'the project team'} may contact you about your
        enquiry by phone or WhatsApp.
      </small>
      <button
        className={styles.primary}
        type="submit"
        name="consent"
        value="on"
        aria-describedby={contactPermissionId}
        disabled={pending}
      >
        {pending ? 'Sending…' : 'Send enquiry'}
        <ArrowUpRight size={18} />
      </button>
    </form>
  );
}
