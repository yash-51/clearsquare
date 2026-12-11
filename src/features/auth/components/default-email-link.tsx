'use client';

import { useActionState, useEffect, useState } from 'react';
import Link from 'next/link';
import { completeEmailSession } from '../actions';
import { INITIAL_FORM_STATE, parseEmailSession } from '../validation';
import styles from '@/features/dashboard/workspace.module.css';

/** Supabase's default invite template returns tokens in the fragment, not a PKCE code. */
export function DefaultEmailLink() {
  const [tokens, setTokens] = useState<ReturnType<typeof parseEmailSession>>(null);
  const [ready, setReady] = useState(false);
  const [state, action, pending] = useActionState(completeEmailSession, INITIAL_FORM_STATE);
  useEffect(() => {
    const fragment = window.location.hash;
    if (fragment) {
      // Remove credentials from the address bar/history before the user continues.
      window.history.replaceState(null, '', window.location.pathname);
      const parsed = parseEmailSession(fragment);
      if (parsed) setTokens(parsed);
    }
    setReady(true);
  }, []);

  if (!ready) return <p role="status">Checking your link…</p>;
  if (!tokens)
    return (
      <p role="alert">
        This link is incomplete or expired.{' '}
        <Link href="/forgot-password">Request a fresh reset link</Link>, or ask your administrator
        for another invitation.
      </p>
    );
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="access_token" value={tokens.access_token} />
      <input type="hidden" name="refresh_token" value={tokens.refresh_token} />
      <input type="hidden" name="type" value={tokens.type} />
      {state.message && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      <button type="submit" className={styles.primaryButton} disabled={pending}>
        {pending ? 'Verifying…' : 'Continue securely'}
      </button>
    </form>
  );
}
