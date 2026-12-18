import { notFound } from 'next/navigation';
import { requireProject } from '@/features/projects/access';
import { ProjectNav } from '@/features/projects/project-nav';
import { BuyerRelatedProjectForm } from '@/features/projects/buyer-related-project-form';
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
  const { project, isPlatformAdmin, supabase } = await requireProject(id);
  if (!isPlatformAdmin) notFound();

  const featuredAvailable = project.buyer_related_project_id !== undefined;
  const [projects, publications] = featuredAvailable
    ? await Promise.all([
        supabase.from('projects').select('id,name').eq('organisation_id', project.organisation_id).neq('id', id).order('name'),
        supabase.from('project_publication_state').select('project_id').eq('organisation_id', project.organisation_id).not('publication_id', 'is', null),
      ])
    : [null, null];
  const publishedIds = new Set(publications?.data?.map(({ project_id }) => project_id));
  const featuredChoices = projects?.data?.filter(({ id }) => publishedIds.has(id)) ?? [];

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
      {!featuredAvailable ? (
        <p className={styles.notice}>Featured project controls become available after the database update.</p>
      ) : projects?.error || publications?.error ? (
        <p role="alert" className={styles.error}>Could not load published projects. Reload to try again.</p>
      ) : (
        <BuyerRelatedProjectForm key={project.updated_at} project={project} choices={featuredChoices} />
      )}
    </>
  );
}
