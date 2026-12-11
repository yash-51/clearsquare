import { AuthForm } from '@/features/auth/components/auth-form';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { requireSession } from '@/features/auth/session';

export default async function ResetPasswordPage() {
  const { user } = await requireSession();
  return (
    <AuthShell
      backToWorkspace
      title="Set your password"
      description={`Choose a password for ${user.email ?? 'your ClearSquare account'}.`}
    >
      <AuthForm mode="password" />
    </AuthShell>
  );
}
