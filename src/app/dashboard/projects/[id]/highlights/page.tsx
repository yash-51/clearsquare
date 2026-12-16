import { ProjectNav } from '@/features/projects/project-nav';
import { ProjectHighlightsForm } from '@/features/projects/project-highlights-form';
import { requireProject } from '@/features/projects/access';
import styles from '@/features/dashboard/workspace.module.css';

export default async function HighlightsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, canManage } = await requireProject(id);
  return (
    <>
      <div className={styles.pageHeading}>
        <h1>{project.name}</h1>
      </div>
      <ProjectNav id={id} active="highlights" showAnalytics={canManage} />
      {canManage ? (
        <ProjectHighlightsForm project={project} />
      ) : (
        <section className={styles.panel}>
          <h2>Project highlights</h2>
          {project.highlights.trim() ? (
            <ul>
              {project.highlights
                .split('\n')
                .map((item, index) => (item.trim() ? <li key={index}>{item.trim()}</li> : null))}
            </ul>
          ) : (
            <p>No highlights have been added.</p>
          )}
        </section>
      )}
    </>
  );
}
