'use client';
import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import { publishProject, changePublication, publishPlotDimensions } from './actions';
import styles from '@/features/dashboard/workspace.module.css';
export function PublishControls({
  projectId,
  revisionId,
  version,
  hasPlacement,
  amenityCount,
  nearbyCount,
  assetCount,
}: {
  projectId: string;
  revisionId: string;
  version: number;
  hasPlacement: boolean;
  amenityCount: number;
  nearbyCount: number;
  assetCount: number;
}) {
  const [state, action, pending] = useActionState(publishProject, INITIAL_FORM_STATE);
  return (
    <>
      {state.message && (
        <p
          className={state.status === 'error' ? styles.error : styles.notice}
          role={state.status === 'error' ? 'alert' : 'status'}
        >
          {state.message}
        </p>
      )}
      <PublishForm
        key={`${revisionId}:${version}`}
        {...{ projectId, revisionId, version, hasPlacement, amenityCount, nearbyCount, assetCount }}
        action={action}
        pending={pending}
      />
    </>
  );
}

// Rotate the idempotency key when the authoritative publication version changes.
// Keep the action result above this boundary so revalidation cannot erase the receipt.
function PublishForm({
  projectId,
  revisionId,
  version,
  hasPlacement,
  amenityCount,
  nearbyCount,
  assetCount,
  action,
  pending,
}: {
  projectId: string;
  revisionId: string;
  version: number;
  hasPlacement: boolean;
  amenityCount: number;
  nearbyCount: number;
  assetCount: number;
  action: (form: FormData) => void;
  pending: boolean;
}) {
  const [key] = useState(() => crypto.randomUUID());
  const [includeContent, setIncludeContent] = useState(false);
  const router = useRouter();
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="revision_id" value={revisionId} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="request_key" value={key} />
      <label>
        <input
          type="checkbox"
          name="include_location"
          defaultChecked={hasPlacement}
          disabled={!hasPlacement || pending}
        />{' '}
        Include saved approximate satellite placement and entrance
      </label>
      <label>
        <input
          type="checkbox"
          name="include_content"
          checked={includeContent}
          onChange={(event) => setIncludeContent(event.target.checked)}
          disabled={pending}
        />{' '}
        Include {amenityCount} active amenities and {nearbyCount} nearby places shown above
      </label>
      <p className={styles.help}>
        {includeContent
          ? 'All listed amenities will be included with their stated completion status, including Proposed.'
          : 'Amenities and nearby places will be omitted from this edition. Select the checkbox to include them.'}
      </p>
      <label>
        <input type="checkbox" name="include_assets" disabled={pending} /> Include {assetCount}{' '}
        photos and documents marked for publication
      </label>
      <label>
        <input type="checkbox" name="acknowledged" required disabled={pending} /> I reviewed the
        project description, contact details, plot labels and areas for public viewing. Placement
        and landscaping are approximate.
      </label>
      <div className={styles.inlineAction}>
        <button className={styles.primaryButton} disabled={pending}>
          {pending ? 'Publishing…' : 'Publish buyer page'}
        </button>
        <button type="button" className={styles.secondaryButton} onClick={() => router.refresh()}>
          Reload
        </button>
      </div>
    </form>
  );
}
export function PublicationChange({
  projectId,
  editionId,
  version,
}: {
  projectId: string;
  editionId: string | null;
  version: number;
}) {
  const [state, action, pending] = useActionState(changePublication, INITIAL_FORM_STATE);
  return (
    <form action={action}>
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="publication_id" value={editionId ?? ''} />
      <input type="hidden" name="version" value={version} />
      <button className={styles.secondaryButton} disabled={pending || state.status === 'success'}>
        {pending ? 'Updating…' : editionId ? 'Restore this edition' : 'Unpublish buyer page'}
      </button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}

export function PublishPlotDimensions({
  projectId,
  version,
  requestKey,
  changes,
}: {
  projectId: string;
  version: number;
  requestKey: string;
  changes: number;
}) {
  const [state, action, pending] = useActionState(publishPlotDimensions, INITIAL_FORM_STATE);
  if (!changes && !state.message) return null;
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="target_project" value={projectId} />
      <input type="hidden" name="expected_version" value={version} />
      <input type="hidden" name="request_id" value={requestKey} />
      {changes > 0 && (
        <>
          <p className={styles.help}>
            {changes} {changes === 1 ? 'parcel has' : 'parcels have'} dimension changes for the
            current buyer edition.
          </p>
          <button className={styles.secondaryButton} disabled={pending}>
            {pending ? 'Publishing…' : 'Publish only plot dimensions'}
          </button>
        </>
      )}
      {state.message && <p role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
    </form>
  );
}
