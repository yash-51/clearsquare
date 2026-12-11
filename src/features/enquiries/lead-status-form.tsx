'use client';
import { useActionState, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, RotateCw } from 'lucide-react';
import type { Enquiry } from '@/lib/supabase/database.types';
import { INITIAL_FORM_STATE, type FormState } from '@/features/auth/validation';
import { updateEnquiry } from './actions';
import { enquiryStatuses, enquiryStatusLabels } from './model';
import styles from './lead-dashboard.module.css';

export function LeadStatusForm({
  lead,
  onSaved,
}: {
  lead: Enquiry;
  onSaved: (message: string) => void;
}) {
  const [status, setStatus] = useState(lead.status);
  const attempt = useRef<{ status: string; key: string } | null>(null);
  const router = useRouter();
  const [state, action, pending] = useActionState(
    async (previous: FormState, form: FormData): Promise<FormState> => {
      const nextStatus = String(form.get('status'));
      if (!attempt.current || attempt.current.status !== nextStatus)
        attempt.current = { status: nextStatus, key: crypto.randomUUID() };
      form.set('request_key', attempt.current.key);
      try {
        const result = await updateEnquiry(previous, form);
        if (result.status === 'success') {
          onSaved(result.message);
          router.refresh();
        }
        return result;
      } catch {
        return {
          status: 'error',
          message: 'Connection interrupted. Retry to confirm the status update.',
        };
      }
    },
    INITIAL_FORM_STATE,
  );
  const locked = pending || state.status === 'success';
  return (
    <form action={action} className={styles.statusForm} aria-label={`Follow up with ${lead.name}`}>
      <input type="hidden" name="id" value={lead.id} />
      <input type="hidden" name="project_id" value={lead.project_id} />
      <input type="hidden" name="version" value={lead.version} />
      <label>
        Follow-up status
        <select
          name="status"
          value={status}
          onChange={(e) => setStatus(e.target.value as Enquiry['status'])}
          disabled={locked}
        >
          {enquiryStatuses.map((s) => (
            <option key={s} value={s}>
              {enquiryStatusLabels[s]}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className={styles.save} disabled={locked || status === lead.status}>
        <Check size={15} />
        {pending ? 'Saving…' : 'Save'}
      </button>
      {state.status === 'error' && (
        <div className={styles.error} role="alert">
          <p>{state.message}</p>
          <button type="button" onClick={() => router.refresh()}>
            <RotateCw size={14} />
            Reload latest
          </button>
        </div>
      )}
    </form>
  );
}
