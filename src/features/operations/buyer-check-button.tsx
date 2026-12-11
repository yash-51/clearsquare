'use client';

import { useActionState } from 'react';
import { refreshBuyerChecks } from './buyer-check-action';
import workspace from '@/features/dashboard/workspace.module.css';

export function BuyerCheckButton() {
  const [message, action, pending] = useActionState(refreshBuyerChecks, '');
  return (
    <form action={action}>
      <button className={workspace.secondaryButton} disabled={pending}>
        {pending ? 'Checking buyer links…' : 'Run due checks'}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
