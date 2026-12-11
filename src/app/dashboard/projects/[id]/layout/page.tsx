import Link from 'next/link';
import { readProject } from '@/features/projects/read-project';
import { ProjectNav } from '@/features/projects/project-nav';
import { LayoutImportForm } from '@/features/layouts/forms';
import { PreparationStatusList } from '@/features/layouts/preparation-status';
import { UploadForm } from '@/features/files/components';
import { layoutStatus } from '@/features/layouts/labels';
import styles from '@/features/dashboard/workspace.module.css';
export default async function LayoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await readProject(id, (supabase, access) =>
    Promise.all([
      supabase
        .from('layout_revisions')
        .select('id,revision_number,status,created_at')
        .eq('project_id', id)
        .order('revision_number', { ascending: false }),
      access.then((context) =>
        context.canManage
          ? supabase
              .from('project_files')
              .select('id,original_name')
              .eq('project_id', id)
              .eq('kind', 'source')
              .eq('upload_status', 'ready')
              .is('archived_at', null)
          : null,
      ),
      access.then((context) =>
        context.canManage
          ? supabase
              .from('layout_preparation_jobs')
              .select('source_file_id,status,message,revision_id')
              .eq('project_id', id)
              .order('created_at', { ascending: false })
              .limit(25)
          : null,
      ),
    ]),
  );
  const [revisions, sources, preparation] = context.result;
  if (revisions.error) throw new Error('Layout revisions could not be loaded.');
  if (sources?.error) throw new Error('Source plans could not be loaded.');
  // Keep the existing import path available until the database migration is applied.
  const preparationUnavailable =
    preparation?.error?.code === 'PGRST205' || preparation?.error?.code === '42P01';
  if (preparation?.error && !preparationUnavailable)
    throw new Error('Layout preparation status could not be loaded.');
  return (
    <>
      <Link href="/dashboard/projects" className={styles.backLink}>
        ← All projects
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Private draft</span>
        <h1>{context.project.name}</h1>
        <p>Prepare a plan, check its plot schedule, and record the review.</p>
      </div>
      <ProjectNav id={id} active="layout" showAnalytics={context.canManage} />
      {context.canManage && (
        <section className={styles.panel}>
          <h2>1. Source plan — PDF / CAD</h2>
          <p>
            {preparationUnavailable
              ? 'Upload the original plan here. Automatic preparation is not configured yet.'
              : 'Upload a layered DXF or a one-page vector PDF. ClearSquare prepares a private draft for review and map placement.'}
          </p>
          {sources?.data?.length ? (
            <details className={styles.resourceEditor}>
              <summary>Upload another source plan</summary>
              <UploadForm projectId={id} sourceOnly />
            </details>
          ) : (
            <UploadForm projectId={id} sourceOnly />
          )}
          <PreparationStatusList
            projectId={id}
            jobs={preparation?.data ?? []}
            sources={sources?.data ?? []}
            isPlatformAdmin={context.isPlatformAdmin}
          />
        </section>
      )}
      <section className={styles.panel}>
        <h2>Layout revisions</h2>
        {revisions.data.length ? (
          <ul className={styles.list}>
            {revisions.data.map((r) => (
              <li key={r.id}>
                <Link href={`/dashboard/projects/${id}/layout/${r.id}`}>
                  <strong>Revision {r.revision_number}</strong> · {layoutStatus[r.status]}
                </Link>
                <span>Geographic alignment pending</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No prepared layouts available yet.</p>
        )}
      </section>
      {context.isPlatformAdmin ? (
        <section className={`${styles.panel} ${styles.resourceSection}`}>
          <h2>Manual JSON import</h2>
          <p>
            Importing creates an immutable draft revision. Previous layouts and plot identities are
            retained.
          </p>
          {sources?.data?.length ? (
            <LayoutImportForm
              projectId={id}
              sources={sources.data}
              requestKey={crypto.randomUUID()}
            />
          ) : (
            <Link className={styles.secondaryButton} href={`/dashboard/projects/${id}/files`}>
              Manage source files
            </Link>
          )}
        </section>
      ) : (
        context.canManage && (
          <p>
            Your operator prepares the layout from your uploaded source plan. You can review each
            revision here.
          </p>
        )
      )}
    </>
  );
}
