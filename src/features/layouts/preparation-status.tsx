'use client';

import Link from 'next/link';
import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';
import { openPreparedLayout } from './actions';

const statuses = {
  queued: 'Queued',
  processing: 'Preparing draft',
  ready: 'Draft ready',
  failed: 'Needs attention',
  imported: 'Draft opened',
};

export type PreparationStatus = {
  source_file_id: string;
  status: keyof typeof statuses;
  message: string;
  revision_id: string | null;
};

function OpenDraft({ projectId, sourceId }: { projectId: string; sourceId: string }) {
  const [state, action, pending] = useActionState(
    openPreparedLayout.bind(null, projectId, sourceId),
    INITIAL_FORM_STATE,
  );
  return (
    <form action={action}>
      <button className={styles.secondaryButton} disabled={pending}>
        {pending ? 'Opening…' : 'Review prepared draft'}
      </button>
      {state.status === 'error' && (
        <p className={styles.error} role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}

export function PreparationStatusList({
  projectId,
  jobs,
  sources,
  isPlatformAdmin,
}: {
  projectId: string;
  jobs: PreparationStatus[];
  sources: { id: string; original_name: string }[];
  isPlatformAdmin: boolean;
}) {
  const router = useRouter();
  const waiting = jobs.some(({ status }) => status === 'queued' || status === 'processing');
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [router, waiting]);
  if (!jobs.length) return null;
  const sourceNames = new Map(sources.map(({ id, original_name }) => [id, original_name]));
  return (
    <ul className={styles.list} aria-label="Automatic layout preparation">
      {jobs.map((job) => (
        <li key={job.source_file_id}>
          <div>
            <strong>{sourceNames.get(job.source_file_id) ?? 'Source plan'}</strong>
            <p>{statuses[job.status]}</p>
            {job.message && <p>{job.message}</p>}
            {job.status === 'ready' && !isPlatformAdmin && (
              <p>Waiting for the operator to open the draft.</p>
            )}
          </div>
          {job.status === 'ready' && isPlatformAdmin && (
            <OpenDraft projectId={projectId} sourceId={job.source_file_id} />
          )}
          {job.revision_id && (
            <Link href={'/dashboard/projects/' + projectId + '/layout/' + job.revision_id}>
              Open revision
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
