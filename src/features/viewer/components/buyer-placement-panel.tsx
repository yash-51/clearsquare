'use client';

import { X } from 'lucide-react';
import { useState } from 'react';
import { nudgePlacement } from '@/features/alignment/placement-tools';
import type { PlacementTransform } from '@/features/alignment/visual-model';
import type { PreviewBudget } from '@/features/maps/preview-model';
import { LocationSearch } from '@/features/maps/components/location-search';
import { coordinateQuery } from '@/features/maps/search-model';
import styles from './buyer-layout-studio.module.css';

export function BuyerPlacementPanel({
  transform,
  opacity,
  notes,
  confirmed,
  configured,
  imageryPaused,
  budget,
  initialFocus,
  pending,
  feedback,
  pickingPin,
  onClose,
  onLocate,
  onTogglePin,
  onBudget,
  onMove,
  onOpacity,
  onNotes,
  onConfirm,
  onSave,
}: {
  transform: PlacementTransform | null;
  opacity: number;
  notes: string;
  confirmed: boolean;
  configured: boolean;
  imageryPaused?: boolean;
  budget: PreviewBudget | null;
  initialFocus: { latitude: number; longitude: number } | null;
  pending: boolean;
  feedback: { error: boolean; text: string } | null;
  pickingPin: boolean;
  onClose: () => void;
  onLocate: (location: { latitude: number; longitude: number }) => void;
  onTogglePin: () => void;
  onBudget: (budget: PreviewBudget) => void;
  onMove: (next: PlacementTransform) => void;
  onOpacity: (value: number) => void;
  onNotes: (value: string) => void;
  onConfirm: (value: boolean) => void;
  onSave: () => void;
}) {
  const [locationMode, setLocationMode] = useState<'search' | 'coordinates' | null>(
    transform ? null : 'search',
  );
  const [coordinateError, setCoordinateError] = useState('');

  return (
    <section className={styles.assets} aria-label="Buyer map placement">
      <header>
        <h2>Adjust layout</h2>
        <button type="button" aria-label="Close layout controls" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      {imageryPaused ? (
        <p>Satellite imagery is disabled in the project’s Controls tab. Enable it there to align the layout against imagery.</p>
      ) : !configured || !budget?.enabled ? (
        <p>Enable satellite previews in Map connection to place the layout.</p>
      ) : (
        <>
          <div className={styles.siteSearch}>
            <div className={styles.locationOptions}>
              <button
                type="button"
                disabled={pending}
                aria-expanded={locationMode === 'search'}
                onClick={() => setLocationMode(locationMode === 'search' ? null : 'search')}
              >
                Search nearby
              </button>
              <button
                type="button"
                disabled={pending}
                aria-expanded={locationMode === 'coordinates'}
                onClick={() =>
                  setLocationMode(locationMode === 'coordinates' ? null : 'coordinates')
                }
              >
                Enter coordinates
              </button>
              <button
                type="button"
                disabled={pending || (!transform && !initialFocus)}
                aria-pressed={pickingPin}
                onClick={onTogglePin}
              >
                {pickingPin ? 'Cancel map pin' : 'Drop map pin'}
              </button>
            </div>
            {pickingPin && <p role="status">Click or tap the satellite map to place the layout.</p>}
            {!transform && !initialFocus && (
              <p>
                Search nearby or enter coordinates to open satellite imagery, then drop a pin for
                the exact spot.
              </p>
            )}
            {initialFocus && (
              <button type="button" disabled={pending} onClick={() => onLocate(initialFocus)}>
                Place at project location
              </button>
            )}
            {locationMode === 'search' && (
              <LocationSearch
                latitude={String(transform?.latitude ?? initialFocus?.latitude ?? '')}
                longitude={String(transform?.longitude ?? initialFocus?.longitude ?? '')}
                disabled={pending}
                onBudget={onBudget}
                onSelect={onLocate}
              />
            )}
            {locationMode === 'coordinates' && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  try {
                    const value = String(
                      new FormData(event.currentTarget).get('coordinates') ?? '',
                    );
                    const point = coordinateQuery(value.trim());
                    if (!point) {
                      setCoordinateError('Enter latitude and longitude separated by a comma.');
                      return;
                    }
                    setCoordinateError('');
                    onLocate(point);
                  } catch (error) {
                    if (error instanceof Error) setCoordinateError(error.message);
                  }
                }}
              >
                <label>
                  Latitude, longitude
                  <input
                    type="text"
                    name="coordinates"
                    placeholder="18.44931, 73.97729"
                    required
                    disabled={pending}
                    autoComplete="off"
                    defaultValue={transform ? `${transform.latitude}, ${transform.longitude}` : ''}
                    onChange={() => setCoordinateError('')}
                  />
                </label>
                <button type="submit" disabled={pending}>
                  Use coordinates
                </button>
                {coordinateError && <p role="alert">{coordinateError}</p>}
              </form>
            )}
          </div>
          {transform && (
            <fieldset disabled={pending}>
              <p>Drag the Move layout handle to reposition the layout, or nudge it by 0.5 m.</p>
              <div className={styles.row}>
                {[
                  { name: 'west', glyph: '←', east: -0.5, north: 0 },
                  { name: 'north', glyph: '↑', east: 0, north: 0.5 },
                  { name: 'south', glyph: '↓', east: 0, north: -0.5 },
                  { name: 'east', glyph: '→', east: 0.5, north: 0 },
                ].map(({ name, glyph, east, north }) => (
                  <button
                    type="button"
                    aria-label={'Move layout ' + name}
                    key={name}
                    onClick={() => {
                      try {
                        onMove(nudgePlacement(transform, east, north));
                      } catch {
                        /* The supported map extent was reached. */
                      }
                    }}
                  >
                    {glyph}
                  </button>
                ))}
              </div>
              <label>
                Rotation ({transform.rotation.toFixed(1)}°)
                <input
                  type="range"
                  min="-180"
                  max="180"
                  step="0.5"
                  value={transform.rotation}
                  onChange={(event) =>
                    onMove({ ...transform, rotation: Number(event.target.value) })
                  }
                />
              </label>
              <label>
                Layout span ({transform.span_metres.toFixed(1)} m)
                <input
                  type="range"
                  min="10"
                  max="2000"
                  step="0.5"
                  value={transform.span_metres}
                  onChange={(event) =>
                    onMove({ ...transform, span_metres: Number(event.target.value) })
                  }
                />
              </label>
              <label>
                Layout opacity
                <input
                  type="range"
                  min="15"
                  max="100"
                  value={opacity}
                  onChange={(event) => onOpacity(Number(event.target.value))}
                />
              </label>
              <label>
                Phase and entrance notes
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={notes}
                  onChange={(event) => onNotes(event.target.value)}
                />
              </label>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => onConfirm(event.target.checked)}
                />
                I checked the location and orientation.
              </label>
              <button
                type="button"
                className={styles.save}
                disabled={!confirmed || notes.trim().length < 10}
                onClick={onSave}
              >
                {pending ? 'Saving…' : 'Save placement draft'}
              </button>
            </fieldset>
          )}
        </>
      )}
      {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    </section>
  );
}
