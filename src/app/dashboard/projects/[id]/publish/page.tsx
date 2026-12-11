import Link from 'next/link';
import { requireProject } from '@/features/projects/access';
import { getPrivateViewer } from '@/features/viewer/queries';
import { ProjectNav } from '@/features/projects/project-nav';
import {
  PublishControls,
  PublicationChange,
  PublishPlotDimensions,
} from '@/features/publishing/publish-controls';
import { BuyerQr } from '@/features/publishing/buyer-qr';
import { buyerShareUrl } from '@/features/publishing/buyer-share-url';
import styles from '@/features/dashboard/workspace.module.css';
export default async function PublishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, project } = await requireProject(id, true);
  const [state, editions, revisions] = await Promise.all([
    supabase.from('project_publication_state').select('*').eq('project_id', id).maybeSingle(),
    supabase
      .from('project_publications')
      .select('*')
      .eq('project_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('layout_revisions')
      .select('*')
      .eq('project_id', id)
      .in('status', ['ready_for_review', 'reviewed'])
      .order('revision_number', { ascending: false })
      .limit(1),
  ]);
  if (state.error || editions.error || revisions.error)
    throw new Error('Publishing setup unavailable. Apply database migration 016.');
  const revision = revisions.data[0];
  const viewer = revision ? await getPrivateViewer(id, revision.id) : null;
  const buyerPath = `/p/${project.public_id}`;
  const currentEdition = editions.data.find((edition) => edition.id === state.data?.publication_id);
  const currentDimensions = new Map(
    currentEdition?.snapshot.data.plots.map((plot) => [plot.id, plot.sourceDimensions]),
  );
  const canPublishDimensions = currentEdition && revision?.id === currentEdition.revision_id;
  const dimensionChanges = canPublishDimensions
    ? (viewer?.data.plots.filter((plot) => plot.sourceDimensions !== currentDimensions.get(plot.id))
        .length ?? 0)
    : 0;
  const shareUrl = buyerShareUrl(project.public_id);
  return (
    <>
      <Link href={`/dashboard/projects/${id}`} className={styles.backLink}>
        ← Project overview
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Publishing</span>
        <h1>Review your buyer page</h1>
        <p>
          Publish an edition explicitly. Availability and prices continue to update from saved
          inventory.
        </p>
      </div>
      <ProjectNav id={id} active="publish" showAnalytics />
      <section className={styles.panel}>
        <h2>{state.data?.publication_id ? 'Buyer page is published' : 'Buyer page is private'}</h2>
        {!state.data?.publication_id && (
          <p>
            Stable buyer link after publication <code>{shareUrl ?? buyerPath}</code>
          </p>
        )}
        {state.data?.publication_id && !shareUrl && (
          <p>
            <Link href={buyerPath} target="_blank">
              Open local buyer page ↗
            </Link>
          </p>
        )}
        {state.data?.publication_id && <BuyerQr publicId={project.public_id} />}
        {currentEdition && (
          <p className={styles.help}>
            Current edition: {currentEdition.snapshot.data.amenities.length} amenities ·{' '}
            {currentEdition.snapshot.data.nearby.length} nearby places ·{' '}
            {currentEdition.snapshot.data.assets.length} photos and documents.
          </p>
        )}
        {state.data?.publication_id && (
          <PublicationChange
            key={state.data.version}
            projectId={id}
            editionId={null}
            version={state.data.version}
          />
        )}
      </section>
      {viewer && revision ? (
        <section className={styles.panel}>
          <h2>Content to review · Revision {revision.revision_number}</h2>
          <h3>{project.name}</h3>
          <p>{project.location_label}</p>
          <p>{project.description || 'No description'}</p>
          <p>{project.highlights}</p>
          <p>
            Buyer contact: {project.contact_name || 'Not set'} ·{' '}
            {project.contact_phone || 'No phone'} · {project.contact_email || 'No email'} · WhatsApp{' '}
            {project.whatsapp_phone || 'not configured'}
          </p>
          <p>
            {viewer.data.plots.length} parcels · {viewer.data.amenities.length} active amenities ·{' '}
            {viewer.data.nearby.length} nearby places · {viewer.data.assets.length} marked files
          </p>
          <p>
            {viewer.data.plots.filter((plot) => plot.sourceDimensions).length} of{' '}
            {viewer.data.plots.length} parcels have source dimensions.{' '}
            <Link href={`/dashboard/projects/${id}/layout/${revision.id}#plot-schedule`}>
              Review plot schedule →
            </Link>
          </p>
          {canPublishDimensions && state.data && (
            <PublishPlotDimensions
              projectId={id}
              version={state.data.version}
              requestKey={crypto.randomUUID()}
              changes={dimensionChanges}
            />
          )}
          <ul>
            {viewer.data.amenities.map((a) => (
              <li key={a.id}>
                {a.name} — {a.status}: {a.description}
              </li>
            ))}
            {viewer.data.nearby.map((n) => (
              <li key={n.id}>
                {n.name}: {n.description}
              </li>
            ))}
            {viewer.data.assets.map((f) => (
              <li key={f.id}>
                {f.original_name} · {f.caption}
              </li>
            ))}
          </ul>
          <p>
            <Link href={`/preview/projects/${id}/${revision.id}`} target="_blank">
              Review plot layout →
            </Link>{' '}
            · <Link href={`/dashboard/projects/${id}/edit`}>Edit buyer content →</Link>
          </p>
          <p className={styles.help}>
            Private plot notes, source plans, staff identities and enquiry details are excluded.
            Landscape artwork is illustrative. Plan review:{' '}
            {revision.status === 'reviewed'
              ? 'reviewed'
              : 'awaiting review; confirm labels and areas before publication'}
            .
          </p>
          <PublishControls
            projectId={id}
            revisionId={revision.id}
            version={state.data?.version ?? 0}
            hasPlacement={Boolean(viewer.mapAccess)}
            amenityCount={viewer.data.amenities.length}
            nearbyCount={viewer.data.nearby.length}
            assetCount={viewer.data.assets.length}
          />
        </section>
      ) : (
        <section className={styles.panel}>
          <h2>Prepare a valid layout first</h2>
          <p>A layout must pass validation before publication.</p>
        </section>
      )}
      {!!editions.data.length && (
        <section className={styles.panel}>
          <h2>Publication history</h2>
          {editions.data.map((e) => (
            <div className={styles.inlineAction} key={e.id}>
              <p>
                {new Date(e.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} ·{' '}
                {e.id.slice(0, 8)} {state.data?.publication_id === e.id ? '· Current' : ''}
              </p>
              {state.data?.publication_id !== e.id && (
                <PublicationChange
                  projectId={id}
                  editionId={e.id}
                  version={state.data?.version ?? 0}
                />
              )}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
