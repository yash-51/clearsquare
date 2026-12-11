import { AuthForm } from '@/features/auth/components/auth-form';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { getSupabaseConfig } from '@/lib/supabase/config';

export default function LoginPage() {
  const configured = Boolean(getSupabaseConfig());
  return (
    <AuthShell title="Welcome back" description="Sign in with the email your team invited.">
      {!configured && (
        <p role="alert">Sign-in setup is pending. Please contact the workspace administrator.</p>
      )}
      <AuthForm mode="login" disabled={!configured} />
    </AuthShell>
  );
}
