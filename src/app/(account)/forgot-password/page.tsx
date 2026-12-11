import Link from 'next/link';
import { AuthForm } from '@/features/auth/components/auth-form';
import { AuthShell } from '@/features/auth/components/auth-shell';

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      description="We’ll send a secure link to the email associated with your account."
    >
      <AuthForm mode="recovery" />
      <p>
        <Link href="/login">Return to sign in</Link>
      </p>
    </AuthShell>
  );
}
