import { useId } from 'react';
import { LocateFixed, Minus, Plus, Rotate3d, RotateCcw, RotateCw, X } from 'lucide-react';
import chrome from '../viewer-chrome.module.css';
import styles from '../camera-controls.module.css';

export function MapCameraControls({
  disabled,
  perspectiveEnabled,
  pitch,
  bearing,
  onPerspective,
  onZoom,
  onFit,
  onCamera,
  onExplore,
}: {
  disabled: boolean;
  perspectiveEnabled: boolean;
  pitch: number;
  bearing: number;
  onPerspective: () => void;
  onZoom: (direction: 1 | -1) => void;
  onFit: () => void;
  onCamera: (camera: { pitch?: number; bearing?: number }) => void;
  onExplore?: () => void;
}) {
  const id = useId();
  const pitched = pitch >= 5;
  const zoomButtons = (
    <>
      <button aria-label="Zoom in" disabled={disabled} onClick={() => onZoom(1)}>
        <Plus size={20} />
      </button>
      <button aria-label="Zoom out" disabled={disabled} onClick={() => onZoom(-1)}>
        <Minus size={20} />
      </button>
    </>
  );
  return (
    <>
      <div className={chrome.rail} aria-label="Map controls" onClick={onExplore}>
        <button
          aria-label={pitched ? 'Switch to overhead view' : 'Switch to perspective view'}
          aria-pressed={pitched}
          disabled={disabled || !perspectiveEnabled}
          onClick={onPerspective}
        >
          <small>{pitched ? '2D' : '3D'}</small>
        </button>
        {perspectiveEnabled && (
          <button aria-label="Rotate and tilt map" disabled={disabled} popoverTarget={id}>
            <Rotate3d size={20} />
          </button>
        )}
        <div className={chrome.zoomButtons}>{zoomButtons}</div>
        <button aria-label="Fit entire project" onClick={onFit} disabled={disabled}>
          <LocateFixed size={20} />
        </button>
      </div>
      <div id={id} popover="auto" className={styles.panel} aria-label="Rotate and tilt controls">
        <header>
          <strong>Adjust your view</strong>
          <button aria-label="Close camera controls" popoverTarget={id} popoverTargetAction="hide">
            <X size={18} />
          </button>
        </header>
        <div className={styles.rotation}>
          <button
            aria-label="Rotate map left 15 degrees"
            onClick={() => onCamera({ bearing: bearing - 15 })}
          >
            <RotateCcw size={18} />
          </button>
          <span>
            {Math.round((bearing + 360) % 360)}°<small>Rotation</small>
          </span>
          <button
            aria-label="Rotate map right 15 degrees"
            onClick={() => onCamera({ bearing: bearing + 15 })}
          >
            <RotateCw size={18} />
          </button>
        </div>
        <div className={styles.compactZoom} role="group" aria-label="Zoom">
          {zoomButtons}
        </div>
        <label className={styles.tilt}>
          <span>
            Tilt <output>{Math.round(pitch)}°</output>
          </span>
          <input
            type="range"
            min="0"
            max="60"
            step="1"
            value={pitch}
            onChange={(event) => onCamera({ pitch: Number(event.target.value) })}
          />
          <small>
            Overhead <span>Angled</span>
          </small>
        </label>
        <button className={styles.reset} onClick={() => onCamera({ bearing: 0, pitch: 0 })}>
          Reset orientation
        </button>
        <p>
          Twist two fingers to rotate and slide them together to tilt. On desktop, right-drag or
          Ctrl-drag the map.
        </p>
      </div>
    </>
  );
}
