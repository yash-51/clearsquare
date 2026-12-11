import Link from 'next/link';
import { readProject } from '@/features/projects/read-project';
import { ProjectNav } from '@/features/projects/project-nav';
import { ResourceForm } from '@/features/project-content/resource-form';
import { amenityLabels, categoryLabels, basisLabels } from '@/features/project-content/labels';
import styles from '@/features/dashboard/workspace.module.css';
export default async function ContentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const {
    project,
    canManage,
    result: [amenities, places],
  } = await readProject(id, (supabase) =>
    Promise.all([
      supabase.from('amenities').select('*').eq('project_id', id).order('name'),
      supabase.from('nearby_places').select('*').eq('project_id', id).order('name'),
    ]),
  );
  if (amenities.error || places.error) throw new Error('Project content could not be loaded.');
  return (
    <>
      <Link href="/dashboard/projects" className={styles.backLink}>
        ← All projects
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Private draft</span>
        <h1>{project.name}</h1>
        <p>Record what is available today and what is planned.</p>
      </div>
      <ProjectNav id={id} active="content" showAnalytics={canManage} />
      <section className={styles.resourceSection}>
        <h2>Amenities</h2>
        <div className={styles.resourceGrid}>
          {amenities.data
            .filter((item) => canManage || item.is_active)
            .map((item) => (
              <article className={styles.panel} key={item.id}>
                <h2>{item.name}</h2>
                <span className={styles.badge}>
                  {item.is_active ? amenityLabels[item.status] : 'Archived'}
                </span>
                <p>{item.description}</p>
                {canManage && (
                  <details className={styles.resourceEditor}>
                    <summary>{item.is_active ? 'Edit amenity' : 'Restore amenity'}</summary>
                    <ResourceForm projectId={id} kind="amenity" item={item} />
                  </details>
                )}
              </article>
            ))}
          {canManage && (
            <section className={styles.panel}>
              <h2>Add amenity</h2>
              <ResourceForm projectId={id} kind="amenity" />
            </section>
          )}
        </div>
        {!amenities.data.length && <p>No amenities added yet.</p>}
      </section>
      <section className={styles.resourceSection}>
        <h2>Nearby places</h2>
        <div className={styles.resourceGrid}>
          {places.data
            .filter((item) => canManage || item.is_active)
            .map((item) => (
              <article className={styles.panel} key={item.id}>
                <h2>{item.name}</h2>
                <span className={styles.badge}>
                  {item.is_active ? categoryLabels[item.category] : 'Archived'}
                </span>
                <p>{item.description}</p>
                {item.distance_value !== null && (
                  <p>
                    {item.distance_value} {item.distance_unit} ·{' '}
                    {item.distance_basis ? basisLabels[item.distance_basis] : ''}
                  </p>
                )}
                {canManage && (
                  <details className={styles.resourceEditor}>
                    <summary>{item.is_active ? 'Edit place' : 'Restore place'}</summary>
                    <ResourceForm projectId={id} kind="nearby" item={item} />
                  </details>
                )}
              </article>
            ))}
          {canManage && (
            <section className={styles.panel}>
              <h2>Add nearby place</h2>
              <ResourceForm projectId={id} kind="nearby" />
            </section>
          )}
        </div>
        {!places.data.length && <p>No nearby places added yet.</p>}
      </section>
    </>
  );
}
