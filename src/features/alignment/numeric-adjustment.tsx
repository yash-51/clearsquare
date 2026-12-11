'use client';
import { useEffect, useState } from 'react';
import workspace from '@/features/dashboard/workspace.module.css';

/** Keep partial numeric text editable; commit only complete values on blur or Enter. */
export function NumericAdjustment({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(Number(value.toFixed(3))));
  const [error, setError] = useState('');
  useEffect(() => {
    setDraft(String(Number(value.toFixed(3))));
    setError('');
  }, [value]);
  function commit() {
    const number = Number(draft);
    if (!draft.trim() || !Number.isFinite(number) || number < min || number > max) {
      setError(`Enter a number from ${min} to ${max}.`);
      return;
    }
    setError('');
    if (Math.abs(number - value) > 0.0005) onChange(number);
  }
  return (
    <label className={workspace.field}>
      {label}
      <input
        type="number"
        step="any"
        min={min}
        max={max}
        value={draft}
        aria-invalid={Boolean(error)}
        onChange={(e) => {
          setDraft(e.target.value);
          setError('');
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
      />
      {error && (
        <span role="alert" className={workspace.error}>
          {error}
        </span>
      )}
    </label>
  );
}
