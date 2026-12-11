'use client';
import { useActionState, useState } from 'react';
import type { Amenity, NearbyPlace } from '@/lib/supabase/database.types';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import { saveResource } from './actions';
import styles from '@/features/dashboard/workspace.module.css';
import { amenityLabels, categoryLabels, basisLabels } from './labels';
export function ResourceForm({
  projectId,
  kind,
  item,
}: {
  projectId: string;
  kind: 'amenity' | 'nearby';
  item?: Amenity | NearbyPlace;
}) {
  const initial: Record<string, string> = {
    name: item?.name ?? '',
    description: item?.description ?? '',
    status: item && 'status' in item ? item.status : 'unconfirmed',
    category: item && 'category' in item ? item.category : 'other',
    latitude: item && 'latitude' in item ? String(item.latitude ?? '') : '',
    longitude: item && 'longitude' in item ? String(item.longitude ?? '') : '',
    distance_value: item && 'distance_value' in item ? String(item.distance_value ?? '') : '',
    distance_unit: item && 'distance_unit' in item ? (item.distance_unit ?? '') : '',
    distance_basis: item && 'distance_basis' in item ? (item.distance_basis ?? '') : '',
  };
  const [values, setValues] = useState(initial);
  const [version, setVersion] = useState(item?.updated_at ?? '');
  const [state, action, pending] = useActionState(
    async (previous: typeof INITIAL_FORM_STATE, form: FormData) => {
      const result = await saveResource(previous, form);
      if (result.status === 'success' && !item) setValues(initial);
      if (result.status === 'success' && result.updatedAt) setVersion(result.updatedAt);
      return result;
    },
    INITIAL_FORM_STATE,
  );
  function input(
    name: string,
    label: string,
    options: { type?: string; maxLength?: number; min?: number; max?: number } = {},
  ) {
    return (
      <label className={styles.field}>
        {label}
        <input
          name={name}
          type={options.type ?? 'text'}
          maxLength={options.maxLength}
          min={options.min}
          max={options.max}
          step={options.type === 'number' ? 'any' : undefined}
          value={values[name]}
          onChange={(e) => setValues({ ...values, [name]: e.target.value })}
          required={name === 'name'}
        />
      </label>
    );
  }
  function select(name: string, label: string, choices: Record<string, string>, optional = false) {
    return (
      <label className={styles.field}>
        {label}
        <select
          name={name}
          value={values[name]}
          onChange={(e) => setValues({ ...values, [name]: e.target.value })}
        >
          {optional && <option value="">Not supplied</option>}
          {Object.entries(choices).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <form
      onReset={(event) => event.preventDefault()}
      action={action}
      className={styles.form}
      aria-busy={pending}
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="project_id" value={projectId} />
      {item && (
        <>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="updated_at" value={version} />
        </>
      )}
      {(!item || item.is_active) && (
        <>
          {input('name', 'Name', { maxLength: 120 })}
          <label className={styles.field}>
            Description
            <textarea
              name="description"
              maxLength={1000}
              rows={3}
              value={values.description}
              onChange={(e) => setValues({ ...values, description: e.target.value })}
            />
          </label>
          {kind === 'amenity' ? (
            select('status', 'Completion status', amenityLabels)
          ) : (
            <>
              {select('category', 'Category', categoryLabels)}
              <div className={styles.twoColumns}>
                {input('latitude', 'Latitude (optional)', { type: 'number', min: -90, max: 90 })}
                {input('longitude', 'Longitude (optional)', {
                  type: 'number',
                  min: -180,
                  max: 180,
                })}
              </div>
              <p className={styles.help}>
                Add both coordinates to show this place as a pin in the buyer's Nearby map. Without
                coordinates, it appears in the list only.
              </p>
              {input('distance_value', 'Distance (optional)', {
                type: 'number',
                min: 0,
                max: 10000,
              })}
              {select('distance_unit', 'Distance unit', { km: 'Kilometres', m: 'Metres' }, true)}
              {select('distance_basis', 'How was it measured?', basisLabels, true)}
              <p className={styles.help}>
                Leave all distance fields blank if unconfirmed. Distances are entered by your team,
                not calculated automatically.
              </p>
            </>
          )}
          <button className={styles.primaryButton} name="operation" value="save" disabled={pending}>
            {pending
              ? 'Saving…'
              : item
                ? 'Save changes'
                : kind === 'amenity'
                  ? 'Add amenity'
                  : 'Add nearby place'}
          </button>
        </>
      )}
      {item && (
        <button
          className={styles.textButton}
          formNoValidate
          name="operation"
          value={item.is_active ? 'archive' : 'restore'}
          disabled={pending}
        >
          {item.is_active ? 'Archive' : 'Restore'}
        </button>
      )}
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
