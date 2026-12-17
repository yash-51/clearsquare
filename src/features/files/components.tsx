'use client';
import { useRef, useState, useActionState } from 'react';
import { useRouter } from 'next/navigation';
import type { ProjectFile } from '@/lib/supabase/database.types';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import { reserveFile, finishFile, changeFile, getFileDownload, moveProjectPhoto } from './actions';
import { fileSelectionError, type FileKind } from './validation';
import styles from '@/features/dashboard/workspace.module.css';
export function UploadForm({
  projectId,
  sourceOnly = false,
}: {
  projectId: string;
  sourceOnly?: boolean;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState<FileKind>('source');
  const [selected, setSelected] = useState(false);
  return (
    <form
      ref={ref}
      className={styles.form}
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const file = form.get('file');
        const selectionError =
          file instanceof File ? fileSelectionError(file, kind) : 'Choose a file first.';
        if (!(file instanceof File) || selectionError) {
          setFailed(true);
          setMessage(selectionError ?? 'Choose a file first.');
          return;
        }
        setPending(true);
        setFailed(false);
        setMessage('Preparing upload…');
        try {
          const reservation = await reserveFile({
            projectId,
            kind,
            name: file.name,
            size: file.size,
          });
          if ('error' in reservation) throw new Error(reservation.error);
          setMessage('Uploading… Keep this page open.');
          const { error } = await createSupabaseBrowserClient()
            .storage.from('project-files')
            .upload(reservation.path, file, { contentType: reservation.mime, upsert: false });
          if (error)
            throw new Error(
              'Upload interrupted. Check the incomplete file below, then archive it and try again.',
            );
          setMessage('Verifying upload…');
          const complete = await finishFile(reservation.id);
          if (complete.error) throw new Error(complete.error);
          setMessage('Uploaded to the private project.');
          const input = ref.current?.elements.namedItem('file');
          if (input instanceof HTMLInputElement) input.value = '';
          setSelected(false);
        } catch (error) {
          setFailed(true);
          setMessage(
            error instanceof Error
              ? error.message
              : 'Upload could not be completed. Please try again.',
          );
        } finally {
          setPending(false);
          router.refresh();
        }
      }}
      aria-busy={pending}
    >
      {!sourceOnly && (
        <label className={styles.field}>
          File purpose
          <select
            name="kind"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as FileKind);
              setSelected(false);
              setFailed(false);
              setMessage('');
              const input = ref.current?.elements.namedItem('file');
              if (input instanceof HTMLInputElement) input.value = '';
            }}
            disabled={pending}
          >
            <option value="source">Layout source (PDF / DWG / DXF)</option>
            <option value="photo">Project photo (JPG / PNG / WebP)</option>
            <option value="document">Buyer document or brochure (PDF / JPG / PNG / WebP)</option>
          </select>
        </label>
      )}
      <label className={styles.field}>
        {sourceOnly ? 'Source plan file (PDF / DWG / DXF)' : 'Choose file'}
        <input
          name="file"
          type="file"
          required
          disabled={pending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const error = fileSelectionError(file, kind);
            setSelected(!error);
            setFailed(Boolean(error));
            setMessage(
              error ??
                `${file.name} selected. Tap ${sourceOnly ? 'Upload source plan' : 'Upload file'} to save it.`,
            );
          }}
          accept={
            kind === 'photo'
              ? '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
              : kind === 'source'
                ? '.pdf,application/pdf,.dwg,.dxf'
                : '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
          }
        />
      </label>
      <p className={styles.help}>
        Up to 20 MB per file. Source plans stay private to project managers. Uploading a revision
        does not replace the map.
      </p>
      {message && (
        <p role={failed ? 'alert' : 'status'} className={failed ? styles.error : styles.notice}>
          {message}
        </p>
      )}
      <button className={styles.primaryButton} disabled={pending || !selected}>
        {pending ? 'Uploading…' : sourceOnly ? 'Upload source plan' : 'Upload file'}
      </button>
    </form>
  );
}
export function FileDownload({ id }: { id: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return (
    <>
      <button
        className={styles.textButton}
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError('');
          try {
            const result = await getFileDownload(id);
            if (result.url) window.location.assign(result.url);
            else setError(result.error ?? 'Download unavailable.');
          } catch {
            setError('Download unavailable. Please try again.');
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? 'Preparing…' : 'Download'}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}
export function PhotoOrderControls({
  file,
  first,
  last,
}: {
  file: ProjectFile;
  first: boolean;
  last: boolean;
}) {
  const [earlier, moveEarlier, earlierPending] = useActionState(
    moveProjectPhoto.bind(null, file.project_id, file.id, -1),
    INITIAL_FORM_STATE,
  );
  const [later, moveLater, laterPending] = useActionState(
    moveProjectPhoto.bind(null, file.project_id, file.id, 1),
    INITIAL_FORM_STATE,
  );
  const pending = earlierPending || laterPending;
  return (
    <form className={styles.form}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          formAction={moveEarlier}
          className={styles.secondaryButton}
          disabled={first || pending}
          aria-label={`Move ${file.original_name} earlier`}
        >
          ↑ Move earlier
        </button>
        <button
          formAction={moveLater}
          className={styles.secondaryButton}
          disabled={last || pending}
          aria-label={`Move ${file.original_name} later`}
        >
          ↓ Move later
        </button>
      </div>
      {earlier.status === 'error' && <p role="alert">{earlier.message}</p>}
      {later.status === 'error' && <p role="alert">{later.message}</p>}
    </form>
  );
}

export function FileDetailsForm({ file }: { file: ProjectFile }) {
  const [state, action, pending] = useActionState(changeFile, INITIAL_FORM_STATE);
  const [caption, setCaption] = useState(file.caption);
  const [order, setOrder] = useState(String(file.sort_order));
  const [buyer, setBuyer] = useState(file.publish_requested);
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <form onReset={(event) => event.preventDefault()} action={action} className={styles.form}>
      <input name="file_id" type="hidden" value={file.id} />
      {!file.archived_at && file.upload_status === 'ready' && (
        <>
          <label className={styles.field}>
            Caption
            <input
              name="caption"
              maxLength={500}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
          </label>
          {file.kind === 'photo' ? (
            <input type="hidden" name="sort_order" value={file.sort_order} />
          ) : (
            <label className={styles.field}>
              Display order
              <input
                type="number"
                name="sort_order"
                min={0}
                max={10000}
                value={order}
                onChange={(e) => setOrder(e.target.value)}
              />
            </label>
          )}
          {file.kind !== 'source' && (
            <label className={styles.checkField}>
              <input
                type="checkbox"
                name="publish_requested"
                checked={buyer}
                onChange={(e) => setBuyer(e.target.checked)}
              />
              Intended for buyers when published
            </label>
          )}
          <p className={styles.help}>This choice does not make the file public.</p>
          {file.kind !== 'source' && file.mime_type.startsWith('image/') && (
            <button
              name="operation"
              value="move-image"
              className={styles.secondaryButton}
              disabled={pending}
            >
              {file.kind === 'photo' ? 'Move to Brochure & documents' : 'Move to Project gallery'}
            </button>
          )}
          <button
            name="operation"
            value="save"
            className={styles.secondaryButton}
            disabled={pending}
          >
            Save file details
          </button>
        </>
      )}
      <button
        name="operation"
        value={file.archived_at ? 'restore' : 'archive'}
        className={styles.textButton}
        disabled={pending}
      >
        {pending ? 'Updating…' : file.archived_at ? 'Restore file' : 'Archive file'}
      </button>
      {file.archived_at && (
        <>
          <label className={styles.checkField}>
            <input
              type="checkbox"
              name="confirm_delete"
              checked={confirmDelete}
              onChange={(event) => setConfirmDelete(event.target.checked)}
              disabled={pending}
            />
            Permanently delete this upload. It won’t be available when restoring older editions.
          </label>
          <button
            name="operation"
            value="delete"
            className={styles.secondaryButton}
            disabled={pending || !confirmDelete}
          >
            Delete permanently
          </button>
        </>
      )}
      {state.message && (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={state.status === 'error' ? styles.error : styles.notice}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
