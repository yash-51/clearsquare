'use client';
import { useId } from 'react';
import { Check, ChevronDown, Layers3, Map as MapIcon, Satellite, Trees, X } from 'lucide-react';
import chrome from '../viewer-chrome.module.css';
import styles from '../mobile-interactions.module.css';
import type { PlotStatusPalette } from '../palette';

export type MapMode = 'layout' | 'satellite';
export type PlotPaletteTrial = {
  value: PlotStatusPalette;
  onChange: (palette: PlotStatusPalette) => void;
};

export function MapPresentation({
  mode,
  satelliteAvailable,
  pending,
  landscaping,
  onMode,
  onLandscaping,
  onExplore,
  paletteTrial,
}: {
  mode: MapMode;
  satelliteAvailable: boolean;
  pending: boolean;
  landscaping: boolean;
  onMode: (mode: MapMode) => void;
  onLandscaping: () => void;
  onExplore?: () => void;
  paletteTrial?: PlotPaletteTrial;
}) {
  const id = useId();
  const options = (
    <>
      <button
        aria-pressed={mode === 'layout'}
        popoverTarget={id}
        popoverTargetAction="hide"
        onClick={() => onMode('layout')}
      >
        <MapIcon size={16} /> Layout
      </button>
      {satelliteAvailable && (
        <button
          aria-pressed={mode === 'satellite'}
          popoverTarget={id}
          popoverTargetAction="hide"
          disabled={pending}
          onClick={() => onMode('satellite')}
        >
          <Satellite size={16} /> Satellite
        </button>
      )}
    </>
  );
  return (
    <>
      <button className={chrome.viewTrigger} popoverTarget={id} onClick={onExplore}>
        <Layers3 size={17} /> View <span>· {mode === 'satellite' ? 'Satellite' : 'Layout'}</span>
        <ChevronDown size={14} />
      </button>
      <div id={id} popover="auto" className={styles.viewPopover} aria-label="Map view options">
        <header>
          <strong>Map view</strong>
          <button aria-label="Close map view options" popoverTarget={id} popoverTargetAction="hide">
            <X size={18} />
          </button>
        </header>
        <div className={styles.backgroundOptions} aria-label="Map background">
          {options}
        </div>
        <button
          className={styles.landscapeOption}
          aria-pressed={landscaping}
          onClick={onLandscaping}
        >
          <Trees size={20} />
          <span>
            Landscaping<small>Illustrative trees</small>
          </span>
          <span className={styles.checkmark}>{landscaping && <Check size={14} />}</span>
        </button>
        {paletteTrial && (
          <fieldset className={styles.paletteTrial}>
            <legend>Plot colours</legend>
            <div className={styles.backgroundOptions}>
              <button
                aria-pressed={paletteTrial.value === 'sageClay'}
                popoverTarget={id}
                popoverTargetAction="hide"
                onClick={() => paletteTrial.onChange('sageClay')}
              >
                Sage &amp; clay
              </button>
              <button
                aria-pressed={paletteTrial.value === 'original'}
                popoverTarget={id}
                popoverTargetAction="hide"
                onClick={() => paletteTrial.onChange('original')}
              >
                Original colours
              </button>
            </div>
          </fieldset>
        )}
        <p>
          Pinch to zoom. Twist two fingers to rotate. Slide two fingers together up or down to tilt.
        </p>
      </div>
    </>
  );
}
