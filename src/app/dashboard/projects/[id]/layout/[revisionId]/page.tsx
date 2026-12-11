import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireProject } from '@/features/projects/access';
import { ProjectNav } from '@/features/projects/project-nav';
import { LayoutPreview } from '@/features/layouts/preview';
import { LayoutReviewForm } from '@/features/layouts/forms';
import { layoutStatus } from '@/features/layouts/labels';
import { FileDownload } from '@/features/files/components';
import styles from '@/features/dashboard/workspace.module.css';
export default async function RevisionPage({
  params,
}: {
  params: Promise<{ id: string; revisionId: string }>;
}) {
  const { id, revisionId } = await params;
  if (!z.uuid().safeParse(revisionId).success) notFound();
  const context = await requireProject(id);
  const result = await context.supabase
    .from('layout_revisions')
    .select('*')
    .eq('project_id', id)
    .eq('id', revisionId)
    .maybeSingle();
  if (result.error) throw new Error('Layout revision could not be loaded.');
  const revision = result.data;
  if (!revision) notFound();
  const plots = await context.supabase
    .from('plot_geometries')
    .select('*')
    .eq('layout_revision_id', revisionId)
    .order('label');
  if (plots.error) throw new Error('Plot schedule could not be loaded.');
  const ordered = plots.data.sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { numeric: true }),
  );
  return (
    <>
      <Link href={`/dashboard/projects/${id}/layout`} className={styles.backLink}>
        ← All revisions
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>{layoutStatus[revision.status]}</span>
        <h1>
          {context.project.name} · Revision {revision.revision_number}
        </h1>
        <p>{revision.local_features.title}</p>
      </div>
      <ProjectNav id={id} active="layout" showAnalytics={context.canManage} />
      {context.isPlatformAdmin &&
        (revision.status === 'ready_for_review' || revision.status === 'reviewed') &&
        !revision.validation_report.errors.length && (
          <Link className={styles.secondaryButton}
            href={`/preview/projects/${id}/${revisionId}?editLayout=1`}>
            Adjust layout on buyer map
          </Link>
        )}
      {(revision.status === 'ready_for_review' || revision.status === 'reviewed') &&
        !revision.validation_report.errors.length && (
          <Link className={styles.secondaryButton} href={`/preview/projects/${id}/${revisionId}`}>
            Open private buyer preview
          </Link>
        )}
      <section className={styles.notice}>
        <strong>Geographic alignment pending</strong>
        <p>Plan review does not establish survey accuracy or publish this project.</p>
        {context.canManage &&
          (revision.status === 'ready_for_review' || revision.status === 'reviewed') && (
            <Link href={`/dashboard/projects/${id}/layout/${revisionId}/alignment`}>
              {context.isPlatformAdmin
                ? 'Place layout on satellite map →'
                : 'View placement drafts →'}
            </Link>
          )}
      </section>
      <section className={`${styles.panel} ${styles.resourceSection}`}>
        <h2>Validation and source</h2>
        <p>{revision.local_features.notes}</p>
        {context.canManage && <FileDownload id={revision.source_file_id} />}
        {revision.validation_report.errors.length ? (
          <details className={styles.resourceEditor}>
            <summary>
              {revision.validation_report.errors.length} geometry issues — review details
            </summary>
            <ul>
              {revision.validation_report.errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </details>
        ) : (
          <p>Geometry checks passed for this local plan.</p>
        )}
        <ul>
          {revision.validation_report.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      </section>
      <section id="plot-schedule" className={`${styles.panel} ${styles.resourceSection}`}>
        <h2>Plan and plot schedule</h2>
        <LayoutPreview
          layout={revision.local_features}
          plots={ordered}
          canManage={context.canManage}
        />
      </section>
      {context.canManage &&
        (revision.status === 'ready_for_review' || revision.status === 'needs_correction') && (
          <section className={`${styles.panel} ${styles.resourceSection}`}>
            <h2>Review this revision</h2>
            <LayoutReviewForm
              projectId={id}
              revisionId={revisionId}
              canApprove={revision.status === 'ready_for_review'}
            />
          </section>
        )}
      {revision.reviewed_at && (
        <section className={`${styles.panel} ${styles.resourceSection}`}>
          <h2>Recorded review</h2>
          <p>
            {layoutStatus[revision.status]} ·{' '}
            {new Intl.DateTimeFormat('en-IN', {
              dateStyle: 'medium',
              timeZone: 'Asia/Kolkata',
            }).format(new Date(revision.reviewed_at))}
          </p>
          <p className={styles.preserveLines}>{revision.review_note || 'No additional note.'}</p>
        </section>
      )}
    </>
  );
}
