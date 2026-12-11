'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { Search, MapPin } from 'lucide-react';
import { searchLocations } from '../search-actions';
import type { LocationResult, LocationSearchState } from '../search-model';
import type { PreviewBudget } from '../preview-model';
import styles from '../satellite.module.css';
import workspace from '@/features/dashboard/workspace.module.css';
const initial: LocationSearchState = { status: 'idle', query: '', message: '', results: [] };
// Keep previous provider results in browser memory; do not serialize them back on later searches.
const performSearch = (_previous: LocationSearchState, form: FormData) => searchLocations(form);
export function LocationSearch({
  latitude,
  longitude,
  disabled,
  onSelect,
  onBudget,
}: {
  latitude: string;
  longitude: string;
  disabled: boolean;
  onSelect: (result: LocationResult) => void;
  onBudget: (budget: PreviewBudget) => void;
}) {
  const submitting = useRef(false);
  const [query, setQuery] = useState('');
  const [state, search, pending] = useActionState(performSearch, initial);
  useEffect(() => {
    if (!pending) submitting.current = false;
  }, [pending]);
  useEffect(() => {
    if (state.budget) onBudget(state.budget);
  }, [state, onBudget]);
  const current = state.query === query.trim().replace(/\s+/g, ' ');
  const attributions = [
    ...new Map(
      state.results.flatMap((result) => result.attributions).map((a) => [`${a.name}:${a.url}`, a]),
    ).values(),
  ];
  return (
    <div className={styles.search}>
      <form
        action={search}
        className={workspace.form}
        onSubmit={(event) => {
          if (submitting.current) event.preventDefault();
          else submitting.current = true;
        }}
      >
        <input type="hidden" name="latitude" value={latitude} />
        <input type="hidden" name="longitude" value={longitude} />
        <label className={workspace.field}>
          Search for a place or address
          <input
            type="search"
            name="query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            minLength={3}
            maxLength={200}
            required
            disabled={disabled || pending}
            placeholder="Magical Foods, Uruli Dewachi, Pune"
            autoComplete="off"
          />
        </label>
        <button className={workspace.primaryButton} disabled={disabled || pending}>
          <Search size={17} />
          {pending ? 'Searching…' : 'Search location'}
        </button>
      </form>
      <p className={workspace.help}>
        Include the area or city for better matches. You can also paste latitude, longitude. Search
        runs when you press the button.
      </p>
      {(current || state.query === '') && state.message && (
        <p
          className={state.status === 'error' ? workspace.error : workspace.help}
          role={state.status === 'error' ? 'alert' : 'status'}
        >
          {state.message}
        </p>
      )}
      {current && state.results.length > 0 && (
        <>
          <ul className={styles.searchResults} aria-label="Location search results">
            {state.results.map((result) => (
              <li key={result.id}>
                <button
                  type="button"
                  disabled={disabled || pending}
                  onClick={() => onSelect(result)}
                >
                  <MapPin size={18} />
                  <span>
                    <strong>{result.name}</strong>
                    <small>{result.address}</small>
                    <small>View on satellite map →</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {state.source === 'google' && (
            <footer className={styles.searchAttribution}>
              <img src="/attribution/google-maps-white.svg" alt="Google Maps" height={18} />
              {attributions.map((a, i) =>
                a.url ? (
                  <a key={i} href={a.url} target="_blank" rel="noopener noreferrer">
                    {a.name}
                  </a>
                ) : (
                  <span key={i}>{a.name}</span>
                ),
              )}
            </footer>
          )}
        </>
      )}
    </div>
  );
}
