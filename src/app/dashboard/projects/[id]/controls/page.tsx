import { notFound } from 'next/navigation';
import { requireProject } from '@/features/projects/access';
import { ProjectNav } from '@/features/projects/project-nav';
import { ProjectControlsForm } from '@/features/projects/project-controls-form';
import styles from '@/features/dashboard/workspace.module.css';

export default async function ProjectControlsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { project, isPlatformAdmin } = await requireProject(id);
  if (!isPlatformAdmin) notFound();

  const LocalPreviewControl =
    process.env.NODE_ENV === 'development'
      ? (await import('@/features/projects/local-preview-control')).LocalPreviewControl
      : null;
  return (
    <>
      <div className={styles.pageHeading}>
        <h1>Controls</h1>
        <p>{project.name}</p>
      </div>
      <ProjectNav id={id} active="controls" showAnalytics />
      {(await searchParams).saved === '1' && (
        <p role="status" className={styles.notice}>
          Controls saved.
        </p>
      )}
      {project.map_disabled_for_testing === undefined ? (
        <p className={styles.notice}>Project controls require database migration 046.</p>
      ) : (
        <ProjectControlsForm key={project.updated_at} project={project}>
          {LocalPreviewControl && <LocalPreviewControl />}
        </ProjectControlsForm>
      )}
    </>
  );
}
