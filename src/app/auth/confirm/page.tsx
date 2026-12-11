import { redirect } from 'next/navigation';
import { AuthForm } from '@/features/auth/components/auth-form';
import { AuthShell } from '@/features/auth/components/auth-shell';
import { DefaultEmailLink } from '@/features/auth/components/default-email-link';

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  // Default recovery templates can return a PKCE code; custom invite templates use a token hash.
  if (typeof params.code === 'string')
    redirect(`/auth/callback?code=${encodeURIComponent(params.code)}&next=/reset-password`);
  const valid =
    typeof params.token_hash === 'string' &&
    params.token_hash.length <= 1024 &&
    (params.type === 'invite' || params.type === 'recovery');
  return (
    <AuthShell
      title="Continue to your workspace"
      description="Verify your secure link to choose a password."
    >
      {valid ? (
        <AuthForm
          mode="confirm"
          tokenHash={params.token_hash as string}
          tokenType={params.type as string}
        />
      ) : (
        <DefaultEmailLink />
      )}
    </AuthShell>
  );
}
