'use client';
import { useActionState, useRef, useState } from 'react';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import { importLayout, reviewLayout } from './actions';
import { crystalCityImport } from './sample';
import { readPreparedLayoutFile } from './prepared-file';
import styles from '@/features/dashboard/workspace.module.css';
export function LayoutImportForm({
  projectId,
  sources,
  requestKey,
}: {
  projectId: string;
  sources: { id: string; original_name: string }[];
  requestKey: string;
}) {
  const [importKey] = useState(requestKey);
  const [json, setJson] = useState('');
  const [source, setSource] = useState(sources.length === 1 ? sources[0].id : '');
  const [fileError, setFileError] = useState('');
  const [fileNotice, setFileNotice] = useState('');
  const [reading, setReading] = useState(false);
  const selection = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState(importLayout, INITIAL_FORM_STATE);
  return (
    <form action={action} className={styles.form} onReset={(e) => e.preventDefault()}>
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="import_key" value={importKey} />
      <label className={styles.field}>
        Uploaded source plan
        <select
          name="source_file_id"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          required
        >
          <option value="" disabled>
            Choose uploaded PDF/CAD
          </option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.original_name}
            </option>
          ))}
        </select>
      </label>
      <p id="prepared-file-help" className={styles.help}>
        The PDF/CAD source is uploaded above. This next picker accepts prepared JSON plot geometry,
        not PDF files. For the supplied Crystal City PDF, you can load the example below instead.
      </p>
      <p className={styles.help}>
        Optional plot edge measurements use edge_measurements, with from and to as zero-based ring
        indices and measure as the plan text. Follow the ring order and skip the repeated closing
        point.
      </p>
      <label className={styles.field}>
        Prepared plot layout (.json only)
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-describedby="prepared-file-help"
          disabled={pending}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const current = ++selection.current;
            setFileError('');
            setFileNotice('');
            setReading(true);
            try {
              const prepared = await readPreparedLayoutFile(file);
              if (selection.current !== current) return;
              setJson(prepared.text);
              setFileNotice(
                `${file.name} loaded — ${prepared.plotCount} parcels. Review, then import.`,
              );
            } catch (error) {
              if (selection.current !== current) return;
              setFileError(error instanceof Error ? error.message : 'This file could not be read.');
              if (fileInput.current) fileInput.current.value = '';
            } finally {
              if (selection.current === current) setReading(false);
            }
          }}
        />
      </label>
      {(reading || fileNotice) && (
        <p role="status">{reading ? 'Reading prepared layout…' : fileNotice}</p>
      )}
      {fileError && (
        <p role="alert" className={styles.error}>
          {fileError}
        </p>
      )}
      <label className={styles.field}>
        Prepared local geometry
        <textarea
          className={styles.geometryInput}
          name="layout_json"
          rows={10}
          required
          value={json}
          onChange={(e) => {
            selection.current++;
            setReading(false);
            setFileError('');
            setFileNotice('');
            setJson(e.target.value);
          }}
          disabled={pending}
          spellCheck={false}
        />
      </label>
      <p className={styles.help}>
        Prepare local-coordinate polygons and the plot schedule from the source plan. Keep stable
        plot keys across revisions. Up to 500 plots and 20,000 vertices.
      </p>
      <button
        type="button"
        className={styles.secondaryButton}
        disabled={pending}
        onClick={() => {
          selection.current++;
          setReading(false);
          setFileError('');
          setFileNotice('Crystal City example loaded — 35 parcels. Review, then import.');
          if (fileInput.current) fileInput.current.value = '';
          setJson(JSON.stringify(crystalCityImport(), null, 2));
        }}
      >
        Load existing Crystal City example
      </button>
      <p className={styles.help}>
        Use this example only with the supplied Crystal City PDF. Geographic alignment and the
        current phase boundary still require review.
      </p>
      {state.message && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      <button
        className={styles.primaryButton}
        disabled={pending || reading || Boolean(fileError) || !json.trim() || !sources.length}
      >
        {pending ? 'Validating and importing…' : 'Import new draft revision'}
      </button>
    </form>
  );
}
export function LayoutReviewForm({
  projectId,
  revisionId,
  canApprove,
}: {
  projectId: string;
  revisionId: string;
  canApprove: boolean;
}) {
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [state, action, pending] = useActionState(reviewLayout, INITIAL_FORM_STATE);
  return (
    <form action={action} className={styles.form} onReset={(e) => e.preventDefault()}>
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="revision_id" value={revisionId} />
      <label className={styles.field}>
        Review notes
        <textarea
          name="note"
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <label className={styles.checkField}>
        <input
          name="confirmed"
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          required
        />
        I have checked the plan, plot labels, source areas, combined parcels and phase extent.
      </label>
      <p className={styles.help}>
        This records a plan/schedule review. Geographic placement and publishing are separate steps.
      </p>
      <div className={styles.inlineAction}>
        <button
          className={styles.primaryButton}
          name="decision"
          value="approve"
          disabled={pending || !canApprove}
        >
          Approve plan & schedule
        </button>
        <button
          className={styles.secondaryButton}
          name="decision"
          value="reject"
          disabled={pending}
        >
          Request corrections
        </button>
      </div>
      {state.message && (
        <p
          className={state.status === 'error' ? styles.error : styles.notice}
          role={state.status === 'error' ? 'alert' : 'status'}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
