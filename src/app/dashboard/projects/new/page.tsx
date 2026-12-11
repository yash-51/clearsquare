import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireWorkspace } from '@/features/auth/session';
import { canManageOrganisation } from '@/features/auth/access';
import { ProjectForm } from '@/features/projects/project-form';
import styles from '@/features/dashboard/workspace.module.css';

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string | string[] }>;
}) {
  const [context, { workspace }] = await Promise.all([requireWorkspace(), searchParams]);
  const organisations = context.organisations.filter((org) =>
    canManageOrganisation(context, org.id),
  );
  if (!context.isPlatformAdmin && !organisations.length) notFound();
  const selectedWorkspace = organisations.find((org) => org.id === workspace);
  return (
    <>
      <Link href="/dashboard/projects" className={styles.backLink}>
        ← All projects
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.eyebrow}>NEW PROJECT</span>
        <h1>Create a project</h1>
        <p>Bring the project information into one private workspace.</p>
      </div>
      {organisations.length ? (
        <ProjectForm
          key={selectedWorkspace?.id}
          organisations={organisations}
          initialOrganisationId={selectedWorkspace?.id}
        />
      ) : (
        <section className={styles.panel}>
          <h2>Create a developer workspace first</h2>
          <p>Each project belongs to a developer or company.</p>
          <Link className={styles.primaryButton} href="/dashboard/organisations">
            Create a workspace
          </Link>
        </section>
      )}
    </>
  );
}
