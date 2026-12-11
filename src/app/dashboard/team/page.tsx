import Link from 'next/link';
import { hasInvitationCredentials } from '@/lib/supabase/admin';
import { SubmitButton } from '@/features/dashboard/components/submit-button';
import {
  dashboardPage,
  dashboardPageSize,
  ListPages,
} from '@/features/dashboard/components/list-pages';
import { notFound } from 'next/navigation';
import { requireWorkspace } from '@/features/auth/session';
import { canManageOrganisation } from '@/features/auth/access';
import { InviteMemberForm } from '@/features/organisations/components/workspace-forms';
import { revokeInvitation } from '@/features/organisations/actions';
import styles from '@/features/dashboard/workspace.module.css';

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const [context, params] = await Promise.all([requireWorkspace(), searchParams]);
  const page = dashboardPage(params.page);
  const start = (page - 1) * dashboardPageSize;
  const deliveryConfigured = hasInvitationCredentials();
  const organisations = context.organisations.filter((org) =>
    canManageOrganisation(context, org.id),
  );
  if (!context.isPlatformAdmin && organisations.length === 0) notFound();
  const result = await context.supabase
    .from('invitations')
    .select('id,organisation_id,email,role,expires_at')
    .is('accepted_at', null)
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(start, start + dashboardPageSize);
  if (result.error) throw new Error('Invitations could not be loaded.');
  return (
    <>
      <div className={styles.pageHeading}>
        <span className={styles.eyebrow}>WORKSPACE PEOPLE</span>
        <h1>Team & access</h1>
        <p>Invite the people who help manage your projects.</p>
      </div>
      <div className={styles.twoColumns}>
        <section className={styles.panel}>
          <h2>Invite a teammate</h2>
          <p>
            {context.isPlatformAdmin
              ? 'Invite a developer owner or sales member.'
              : 'Sales members can access projects in this workspace. Only developers can manage the team.'}
          </p>
          {organisations.length === 0 ? (
            <div className={styles.setupPrompt}>
              <p>Create a developer workspace first, then invite its team.</p>
              <Link href="/dashboard/organisations" className={styles.secondaryButton}>
                Create a workspace
              </Link>
            </div>
          ) : (
            <>
              {!deliveryConfigured && (
                <p className={styles.notice}>
                  {context.isPlatformAdmin
                    ? 'Email invitations are not ready yet. Complete email delivery setup before inviting your team.'
                    : 'Email invitations are temporarily unavailable. Contact your platform administrator.'}
                </p>
              )}
              <InviteMemberForm
                organisations={organisations}
                isAdmin={context.isPlatformAdmin}
                deliveryConfigured={deliveryConfigured}
              />
            </>
          )}
        </section>
        <section className={styles.panel}>
          <h2>Pending invitations</h2>
          {result.data.length ? (
            <ul className={styles.list}>
              {result.data.slice(0, dashboardPageSize).map((invite) => (
                <li key={invite.id}>
                  <strong>{invite.email}</strong>
                  <span>
                    {organisations.find((org) => org.id === invite.organisation_id)?.name} ·{' '}
                    {invite.role === 'owner' ? 'Developer owner' : 'Sales member'}
                  </span>
                  <span>
                    {new Date(invite.expires_at).getTime() < Date.now()
                      ? 'Expired — send again to renew'
                      : 'Awaiting acceptance'}
                  </span>
                  {(context.isPlatformAdmin || invite.role === 'sales') && (
                    <form action={revokeInvitation}>
                      <input type="hidden" name="invitationId" value={invite.id} />
                      <SubmitButton className={styles.textButton} pendingLabel="Revoking…">
                        Revoke invitation
                      </SubmitButton>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>
              {page > 1
                ? 'No invitations on this page.'
                : 'No invitations awaiting acceptance. New invitations will appear here.'}
            </p>
          )}
          <ListPages
            page={page}
            hasNext={result.data.length > dashboardPageSize}
            label="Invitation pages"
          />
        </section>
      </div>
    </>
  );
}
