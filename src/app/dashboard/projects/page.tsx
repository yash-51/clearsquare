import Link from 'next/link';
import { ArrowUpRight, FolderOpen, MapPinned } from 'lucide-react';
import { getProjects } from '@/features/projects/queries';
import { requireWorkspace } from '@/features/auth/session';
import { canManageOrganisation } from '@/features/auth/access';
import { AcceptInvitationsForm } from '@/features/auth/components/accept-invitations-form';
import { NavigationHint } from '@/features/dashboard/components/navigation-hint';
import {
  dashboardPage,
  dashboardPageSize,
  ListPages,
} from '@/features/dashboard/components/list-pages';
import { getMapHealth } from '@/features/maps/map-health';
import { MapHealthAlert } from '@/features/maps/components/map-health-alert';
import styles from '@/features/dashboard/workspace.module.css';

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; deleted?: string }>;
}) {
  const params = await searchParams;
  const page = dashboardPage(params.page);
  const [context, rows] = await Promise.all([
    requireWorkspace(),
    getProjects((page - 1) * dashboardPageSize, dashboardPageSize),
  ]);
  const projects = rows.slice(0, dashboardPageSize);
  const mapHealth = context.isPlatformAdmin ? await getMapHealth(context.supabase, false) : null;
  const hasAccess = context.isPlatformAdmin || context.memberships.length > 0;
  return (
    <>
      <div className={styles.pageHeading}>
        <span className={styles.eyebrow}>PROJECT DIRECTORY</span>
        <h1>Your projects</h1>
        <p>
          {hasAccess
            ? 'Every project you have access to, in one place.'
            : 'Your account is ready. A workspace invitation connects you with your team.'}
        </p>
      </div>
      {context.isPlatformAdmin && params.deleted === '1' && (
        <p className={styles.notice} role="status">
          Project deleted.
        </p>
      )}
      <MapHealthAlert affected={mapHealth?.affected ?? 0} />
      {(context.isPlatformAdmin ||
        context.organisations.some((org) => canManageOrganisation(context, org.id))) && (
        <p>
          <Link className={styles.primaryButton} href="/dashboard/projects/new">
            Create project
          </Link>
        </p>
      )}
      <div className={styles.summaryStrip}>
        <span>
          <strong>{projects.length}</strong> projects on this page
        </span>
        <span>
          <strong>{context.organisations.length}</strong> developer workspaces
        </span>
      </div>
      {projects.length ? (
        <div className={styles.projectGrid}>
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/dashboard/projects/${project.id}`}
              prefetch={false}
              className={styles.projectCard}
            >
              <div className={styles.projectArtwork}>
                <MapPinned size={42} strokeWidth={1.1} />
              </div>
              <div className={styles.cardBody}>
                <span className={styles.badge}>Draft</span>
                <h2>{project.name}</h2>
                <p>
                  {context.organisations.find((org) => org.id === project.organisation_id)?.name}
                </p>
                <span className={styles.cardLink}>
                  Open project
                  <ArrowUpRight size={17} />
                  <NavigationHint />
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : page > 1 ? (
        <p>No projects on this page.</p>
      ) : (
        <section className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <FolderOpen size={30} strokeWidth={1.4} aria-hidden="true" />
          </div>
          <h2>{hasAccess ? 'A place for your next project' : 'Waiting for workspace access'}</h2>
          <p>
            {hasAccess
              ? 'Your team’s projects will appear here, ready to organise and share.'
              : 'Ask your administrator to invite this email address, then accept your pending invitations.'}
          </p>
          {context.isPlatformAdmin && context.organisations.length === 0 && (
            <Link className={styles.secondaryButton} href="/dashboard/organisations">
              Set up a developer workspace
            </Link>
          )}
        </section>
      )}
      <ListPages page={page} hasNext={rows.length > dashboardPageSize} label="Project pages" />
      <AcceptInvitationsForm />
    </>
  );
}
