import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireWorkspace } from '@/features/auth/session';
import { CreateOrganisationForm } from '@/features/organisations/components/workspace-forms';
import styles from '@/features/dashboard/workspace.module.css';

export default async function OrganisationsPage() {
  const context = await requireWorkspace();
  if (!context.isPlatformAdmin) notFound();
  const nameCounts = new Map<string, number>();
  for (const organisation of context.organisations) {
    const name = organisation.name.trim().toLowerCase();
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  return (
    <>
      <div className={styles.pageHeading}>
        <span className={styles.eyebrow}>PLATFORM ADMIN</span>
        <h1>Developer workspaces</h1>
        <p>Keep each developer’s projects and team together.</p>
      </div>
      <div className={styles.twoColumns}>
        <section className={styles.panel}>
          <h2>Create a workspace</h2>
          <p>Start with the developer or company name.</p>
          <CreateOrganisationForm />
        </section>
        <section className={styles.panel}>
          <h2>Existing workspaces</h2>
          {context.organisations.length ? (
            <ul className={styles.list}>
              {context.organisations.map((org) => (
                <li key={org.id}>
                  <strong>{org.name}</strong>
                  {(nameCounts.get(org.name.trim().toLowerCase()) ?? 0) > 1 && (
                    <span>Workspace {org.id.slice(0, 8)}</span>
                  )}
                  <Link
                    href={{ pathname: '/dashboard/projects/new', query: { workspace: org.id } }}
                    className={styles.backLink}
                  >
                    Create project
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>No developer workspaces yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
