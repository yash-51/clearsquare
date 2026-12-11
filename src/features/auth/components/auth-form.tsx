'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { confirmEmailLink, requestPasswordReset, signIn, updatePassword } from '../actions';
import { INITIAL_FORM_STATE } from '../validation';
import { PasswordField } from './password-field';
import styles from '@/features/dashboard/workspace.module.css';

type Props = {
  mode: 'login' | 'recovery' | 'password' | 'confirm';
  disabled?: boolean;
  tokenHash?: string;
  tokenType?: string;
};

const actions = {
  login: signIn,
  recovery: requestPasswordReset,
  password: updatePassword,
  confirm: confirmEmailLink,
};
const labels = {
  login: 'Sign in',
  recovery: 'Send reset link',
  password: 'Save password',
  confirm: 'Continue securely',
};

export function AuthForm({ mode, disabled, tokenHash, tokenType }: Props) {
  const [state, action, pending] = useActionState(actions[mode], INITIAL_FORM_STATE);
  return (
    <form action={action} className={styles.form}>
      {(mode === 'login' || mode === 'recovery') && (
        <label className={styles.field}>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="you@company.com"
          />
        </label>
      )}
      {(mode === 'login' || mode === 'password') && (
        <PasswordField
          label={mode === 'password' ? 'New password' : 'Password'}
          name="password"
          autoComplete={mode === 'password' ? 'new-password' : 'current-password'}
          required
          minLength={mode === 'password' ? 12 : 1}
          maxLength={256}
          aria-describedby={mode === 'password' ? 'password-hint' : undefined}
        />
      )}
      {mode === 'password' && (
        <>
          <p id="password-hint" className={styles.help}>
            Use at least 12 characters. A unique passphrase works well.
          </p>
          <PasswordField
            label="Confirm password"
            name="confirmation"
            autoComplete="new-password"
            required
            maxLength={256}
          />
        </>
      )}
      {mode === 'confirm' && (
        <>
          <input type="hidden" name="token_hash" value={tokenHash ?? ''} />
          <input type="hidden" name="type" value={tokenType ?? ''} />
        </>
      )}
      {mode === 'login' && (
        <Link href="/forgot-password" className={styles.formLink}>
          Forgot password?
        </Link>
      )}
      {state.message && (
        <p
          className={state.status === 'error' ? styles.error : styles.notice}
          role={state.status === 'error' ? 'alert' : 'status'}
        >
          {state.message}
        </p>
      )}
      <button className={styles.primaryButton} disabled={pending || disabled} type="submit">
        {pending ? 'Please wait…' : labels[mode]}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}
