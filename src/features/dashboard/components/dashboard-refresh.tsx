'use client';

import { useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import styles from '@/features/dashboard/workspace.module.css';

export function DashboardRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') startTransition(() => router.refresh());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [router]);
  return (
    <button
      type="button"
      className={styles.secondaryButton}
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? 'Refreshing…' : 'Refresh'}
    </button>
  );
}
