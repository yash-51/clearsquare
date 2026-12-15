import Link from 'next/link';
import { ProjectNav } from '@/features/projects/project-nav';
import { readProject } from '@/features/projects/read-project';
import { DeleteProjectForm } from '@/features/projects/delete-project-form';
import { BuyerQr } from '@/features/publishing/buyer-qr';
import styles from '@/features/dashboard/workspace.module.css';
import { crystalCityProjectId } from '@/features/viewer/phase-two-placement';

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const {
    project,
    canManage,
    isPlatformAdmin,
    result: [publication, placementRevision],
  } = await readProject(id, (supabase, access) =>
    Promise.all([
      supabase
        .from('project_publication_state')
        .select('publication_id')
        .eq('project_id', id)
        .maybeSingle(),
      access.then(({ isPlatformAdmin }) =>
        isPlatformAdmin
          ? supabase
              .from('layout_revisions')
              .select('id')
              .eq('project_id', id)
              .in('status', ['ready_for_review', 'reviewed'])
              .filter('validation_report->errors', 'eq', '[]')
              .order('revision_number', { ascending: false })
              .limit(1)
              .maybeSingle()
          : null,
      ),
    ]),
  );
  if (placementRevision?.error) throw new Error('Layout revisions could not be loaded.');
  return (
    <>
      <Link href="/dashboard/projects" className={styles.backLink}>
        ← All projects
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>
          {publication.data?.publication_id ? 'Published' : 'Draft'}
        </span>
        <h1>{project.name}</h1>
        <p>
          {publication.data?.publication_id
            ? 'A published buyer edition is available. Workspace edits stay private until republished.'
            : 'This project is private to your workspace.'}
        </p>
      </div>
      <ProjectNav id={id} active="overview" showAnalytics={canManage} />
      {canManage && (
        <div className={styles.inlineAction}>
          <Link className={styles.secondaryButton} href={`/dashboard/projects/${id}/map`}>
            View admin map
          </Link>
          <Link className={styles.primaryButton} href={`/dashboard/projects/${id}/edit`}>
            Edit project
          </Link>
          {placementRevision?.data && (
            <Link
              className={styles.secondaryButton}
              href={`/preview/projects/${id}/${placementRevision.data.id}?editLayout=1`}
            >
              Adjust layout on buyer map
            </Link>
          )}
          {isPlatformAdmin &&
            project.id === crystalCityProjectId &&
            publication.data?.publication_id && (
              <Link
                className={styles.secondaryButton}
                href={`/p/${project.public_id}?editPhase2=1`}
              >
                Adjust Phase 2 on the map
              </Link>
            )}
        </div>
      )}
      {canManage && publication.data?.publication_id && (
        <section className={styles.panel}>
          <h2>Buyer page QR code</h2>
          <BuyerQr publicId={project.public_id} />
        </section>
      )}
      <section className={styles.panel}>
        <h2>Project overview</h2>
        <p>{project.location_label || 'Location not added yet.'}</p>
        <p className={styles.preserveLines}>{project.description || 'No description added yet.'}</p>
        {project.highlights && (
          <ul>
            {project.highlights
              .split('\n')
              .filter(Boolean)
              .map((line, index) => (
                <li key={index}>{line}</li>
              ))}
          </ul>
        )}
        <dl className={styles.detailsList}>
          <dt>Contact name</dt>
          <dd>{project.contact_name || 'Not supplied'}</dd>
          <dt>Phone</dt>
          <dd>{project.contact_phone || 'Not supplied'}</dd>
          <dt>Email</dt>
          <dd>{project.contact_email || 'Not supplied'}</dd>
          <dt>WhatsApp</dt>
          <dd>{project.whatsapp_phone || 'Not supplied'}</dd>
          <dt>Entrance</dt>
          <dd>
            {project.entrance_latitude === null
              ? 'Not supplied'
              : `${project.entrance_latitude}, ${project.entrance_longitude}`}
          </dd>
          <dt>Area unit</dt>
          <dd>
            {
              { sq_ft: 'Square feet', sq_yd: 'Square yards', sq_m: 'Square metres' }[
                project.area_unit
              ]
            }
          </dd>
          <dt>Accent colour</dt>
          <dd>{project.accent_color}</dd>
          <dt>Price display</dt>
          <dd>{project.show_prices ? 'Show when supplied' : 'Hidden'}</dd>
          <dt>Angled map view</dt>
          <dd>{project.perspective_enabled ? 'Enabled' : 'Disabled'}</dd>
        </dl>
        <p className={styles.help}>
          Created{' '}
          {new Intl.DateTimeFormat('en-IN', {
            dateStyle: 'medium',
            timeZone: 'Asia/Kolkata',
          }).format(new Date(project.created_at))}
        </p>
      </section>
      {isPlatformAdmin && <DeleteProjectForm id={project.id} name={project.name} />}
    </>
  );
}
