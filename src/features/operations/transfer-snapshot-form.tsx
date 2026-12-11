'use client';

import { useActionState } from 'react';
import type { TransferSnapshot } from './usage-model';
import { saveTransferSnapshot } from './usage-actions';
import workspace from '@/features/dashboard/workspace.module.css';

export function TransferSnapshotForm({ snapshot }: { snapshot: TransferSnapshot | null }) {
  const [message, action, pending] = useActionState(saveTransferSnapshot, '');
  return (
    <details>
      <summary>Record transfer from Supabase Usage</summary>
      <form className={workspace.form} action={action}>
        <p>Enter the totals and billing dates shown in your Supabase organisation’s Usage page.</p>
        <label className={workspace.field}>
          Billing period start
          <input name="start_date" type="date" defaultValue={snapshot?.period_start} required />
        </label>
        <label className={workspace.field}>
          Billing period end
          <input name="end_date" type="date" defaultValue={snapshot?.period_end} required />
        </label>
        <label className={workspace.field}>
          Uncached transfer (MB)
          <input
            name="uncached"
            type="number"
            min="0"
            step="0.01"
            defaultValue={snapshot?.uncached_mb}
            required
          />
        </label>
        <label className={workspace.field}>
          Cached transfer (MB)
          <input
            name="cached"
            type="number"
            min="0"
            step="0.01"
            defaultValue={snapshot?.cached_mb}
            required
          />
        </label>
        <div>
          <button className={workspace.secondaryButton} disabled={pending}>
            {pending ? 'Saving…' : 'Save snapshot'}
          </button>
        </div>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}
