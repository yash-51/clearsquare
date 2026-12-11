'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ChevronDown, KeyRound, LogOut, UserRound } from 'lucide-react';
import { signOut } from '@/features/auth/actions';
import { SubmitButton } from './submit-button';
import styles from '../workspace.module.css';

export function AccountMenu({ email, role }: { email: string; role: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) ref.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  return (
    <details
      ref={ref}
      className={styles.accountMenu}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && ref.current?.open) {
          ref.current.open = false;
          ref.current.querySelector('summary')?.focus();
        }
      }}
    >
      <summary>
        <UserRound size={17} aria-hidden="true" />
        <span>Account</span>
        <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <div className={styles.accountPanel}>
        <span className={styles.badge}>{role}</span>
        <p>{email}</p>
        <Link
          href="/reset-password"
          onClick={() => {
            if (ref.current) ref.current.open = false;
          }}
        >
          <KeyRound size={16} aria-hidden="true" />
          Change password
        </Link>
        <form action={signOut}>
          <SubmitButton pendingLabel="Signing out…">
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </SubmitButton>
        </form>
      </div>
    </details>
  );
}
