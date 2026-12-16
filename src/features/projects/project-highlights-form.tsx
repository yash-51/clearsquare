'use client';

import { useActionState, useState } from 'react';
import type { Project } from '@/lib/supabase/database.types';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import styles from '@/features/dashboard/workspace.module.css';
import { saveProjectHighlights } from './actions';

export function ProjectHighlightsForm({ project }: { project: Project }) {
  const [state, action, pending] = useActionState(
    saveProjectHighlights.bind(null, project.id, project.highlights),
    INITIAL_FORM_STATE,
  );
  const [highlights, setHighlights] = useState(() =>
    (project?.highlights ?? '')
      .split(/\r?\n/)
      .map((text) => text.trim())
      .filter(Boolean),
  );
  const savedHighlights = highlights
    .map((text) => text.trim())
    .filter(Boolean)
    .join('\n');
  const highlightsTooLong = savedHighlights.length > 2000;

  return (
    <form action={action} className={styles.form} onReset={(event) => event.preventDefault()}>
      <section className={styles.panel}>
        <h2>Project highlights</h2>
        <p>
          Add confirmed features buyers should know about, such as concrete roads, tap water or
          street lights.
        </p>
        <input type="hidden" name="highlights" value={savedHighlights} />
        <div className={styles.form}>
          {highlights.map((highlight, index) => (
            <div key={index} className={styles.field}>
              <input
                aria-label={`Highlight ${index + 1}`}
                value={highlight}
                maxLength={2000}
                onChange={(event) => {
                  const value = event.target.value;
                  setHighlights((items) => items.map((item, i) => (i === index ? value : item)));
                }}
              />
              <button
                type="button"
                onClick={() => setHighlights((items) => items.filter((_, i) => i !== index))}
              >
                Remove highlight {index + 1}
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setHighlights((items) => [...items, ''])}>
            Add highlight
          </button>
          {highlightsTooLong && (
            <p role="alert">Keep project highlights within 2,000 characters total.</p>
          )}
        </div>
      </section>
      {state.message && <p role={state.status === 'error' ? 'alert' : 'status'}>{state.message}</p>}
      <button className={styles.primaryButton} disabled={pending || highlightsTooLong}>
        {pending ? 'Saving…' : 'Save highlights'}
      </button>
    </form>
  );
}
