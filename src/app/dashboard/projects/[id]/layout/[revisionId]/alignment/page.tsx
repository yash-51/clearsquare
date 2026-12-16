import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireProject } from '@/features/projects/access';
import { ProjectNav } from '@/features/projects/project-nav';
import { AlignmentForm, FitReport } from '@/features/alignment/form';
import {
  alignmentEvidenceSchema,
  fitAlignment,
  type AlignmentFit,
} from '@/features/alignment/model';
import styles from '@/features/dashboard/workspace.module.css';
import { VisualPlacementEditor } from '@/features/alignment/visual-editor';
import { visualEvidenceSchema } from '@/features/alignment/visual-model';
import { mapPreviewBudget } from '@/features/maps/budget';
import { isGoogleMapsConfigured } from '@/features/maps/server';

export default async function AlignmentPage({
  params,
}: {
  params: Promise<{ id: string; revisionId: string }>;
}) {
  const { id, revisionId } = await params;
  if (!z.uuid().safeParse(revisionId).success) notFound();
  const context = await requireProject(id, true);
  const revision = await context.supabase
    .from('layout_revisions')
    .select('*')
    .eq('project_id', id)
    .eq('id', revisionId)
    .maybeSingle();
  if (revision.error) throw new Error('Layout revision could not be loaded.');
  if (
    !revision.data ||
    !['ready_for_review', 'reviewed'].includes(revision.data.status) ||
    revision.data.validation_report.errors.length
  )
    notFound();
  const drafts = await context.supabase
    .from('layout_alignment_drafts')
    .select('*')
    .eq('layout_revision_id', revisionId)
    .eq('project_id', id)
    .order('version', { ascending: false })
    .limit(10);
  if (drafts.error) throw new Error('Alignment evidence could not be loaded. Check migration 008.');
  const latest = drafts.data[0] ?? null;
  // The saved placement must survive more than ten later coordinate-evidence drafts.
  const visual = await context.supabase
    .from('layout_alignment_drafts')
    .select('evidence')
    .eq('layout_revision_id', revisionId)
    .eq('project_id', id)
    .eq('evidence->>format', 'apexplot-visual-placement-v1')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (visual.error) throw new Error('Saved placement could not be loaded.');
  const visualEvidence = visualEvidenceSchema.safeParse(visual.data?.evidence);
  const mapDisabledForTesting = context.project.map_disabled_for_testing === true;
  const budget = context.isPlatformAdmin && !mapDisabledForTesting
    ? await mapPreviewBudget(context.supabase, 'status').catch(() => null)
    : null;
  let fit: AlignmentFit | null = null;
  const evidence = alignmentEvidenceSchema.safeParse(latest?.evidence);
  if (evidence.success) {
    try {
      fit = fitAlignment(revision.data.local_features, evidence.data);
    } catch {
      /* An invalid draft can be corrected; it must never become approved geometry. */
    }
  }
  return (
    <>
      <Link href={`/dashboard/projects/${id}/layout/${revisionId}`} className={styles.backLink}>
        ← Revision {revision.data.revision_number}
      </Link>
      <div className={styles.pageHeading}>
        <span className={styles.badge}>Private preparation · placement not approved</span>
        <h1>Place the project layout</h1>
        <p>
          {context.project.name} · Revision {revision.data.revision_number}
        </p>
      </div>
      <ProjectNav id={id} active="layout" showAnalytics />
      <section className={styles.notice}>
        <strong>Start with an approximate visual placement</strong>
        <p>
          Move, rotate and resize the prepared plan using your knowledge of the phase. No individual
          plots need redrawing. Survey or CAD control coordinates can improve verification later.
        </p>
      </section>
      {mapDisabledForTesting ? (
        <p className={styles.notice}>The project map is disabled for testing.</p>
      ) : context.isPlatformAdmin ? (
        <VisualPlacementEditor
          key={revisionId}
          projectId={id}
          revisionId={revisionId}
          layout={revision.data.local_features}
          saved={visualEvidence.success ? visualEvidence.data : null}
          expectedDraftId={latest?.id ?? null}
          requestKey={crypto.randomUUID()}
          initialBudget={budget}
          configured={isGoogleMapsConfigured()}
          initialFocus={
            context.project.entrance_latitude !== null &&
            context.project.entrance_longitude !== null
              ? {
                  latitude: context.project.entrance_latitude,
                  longitude: context.project.entrance_longitude,
                }
              : null
          }
        />
      ) : visualEvidence.success ? (
        <section className={`${styles.panel} ${styles.resourceSection}`}>
          <h2>Approximate visual placement saved</h2>
          <p>{visualEvidence.data.phase_note}</p>
          <p>This private draft is pending geographic verification and publication.</p>
        </section>
      ) : null}
      <details className={`${styles.panel} ${styles.resourceSection}`}>
        <summary>Advanced: independent coordinate alignment</summary>
        <section className={`${styles.panel} ${styles.resourceSection}`}>
          <h2>
            {context.isPlatformAdmin ? 'Prepare control points' : 'Latest coordinate evidence'}
          </h2>
          {context.isPlatformAdmin ? (
            <AlignmentForm
              projectId={id}
              revisionId={revisionId}
              layout={revision.data.local_features}
              saved={latest && evidence.success ? { ...latest, evidence: evidence.data } : null}
              expectedDraftId={latest?.id ?? null}
              requestKey={crypto.randomUUID()}
            />
          ) : latest && evidence.success ? (
            <>
              <p>
                Draft {latest.version} · {evidence.data.source.replaceAll('_', ' ')}
              </p>
              <p>{evidence.data.source_note}</p>
              <p>{evidence.data.phase_note}</p>
              {fit ? (
                <FitReport fit={fit} />
              ) : (
                <p>
                  The operator needs to correct these control points before placement can be
                  reviewed.
                </p>
              )}
            </>
          ) : (
            <p>
              Your operator has not saved alignment evidence for this revision yet. Supply matching
              plan corners and independent site coordinates to continue.
            </p>
          )}
        </section>
      </details>
      {drafts.data.length > 0 && (
        <section className={`${styles.panel} ${styles.resourceSection}`}>
          <h2>Evidence history</h2>
          <p>
            The latest ten saved drafts are listed below. Previous evidence is retained; no draft is
            geographically approved.
          </p>
          <ul className={styles.list}>
            {drafts.data.map((draft) => (
              <li key={draft.id}>
                <strong>Draft {draft.version}</strong>
                <span>
                  {new Intl.DateTimeFormat('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Asia/Kolkata',
                  }).format(new Date(draft.created_at))}{' '}
                  IST · {draft.evidence.source.replaceAll('_', ' ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
