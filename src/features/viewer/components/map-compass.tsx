import type { RefObject } from 'react';
import styles from '../viewer-chrome.module.css';

/** Only the needle rotates during a gesture; the accessible reset target stays still. */
export function MapCompass({
  needle,
  geographic,
  disabled,
  onReset,
}: {
  needle: RefObject<SVGSVGElement | null>;
  geographic: boolean;
  disabled: boolean;
  onReset: () => void;
}) {
  return (
    <button
      className={styles.compass}
      onClick={onReset}
      disabled={disabled}
      aria-label={geographic ? 'Reset map north' : 'Reset layout orientation'}
      title={
        geographic ? 'Reset map north' : 'Layout orientation; geographic north not established'
      }
    >
      <svg ref={needle} width="58" height="58" viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="27" fill="none" stroke="#ffffff28" />
        {[45, 135, 225, 315].map((angle) => (
          <path key={angle} d="M30 5V8" stroke="#aaa9a2" transform={`rotate(${angle} 30 30)`} />
        ))}
        <text x="30" y="12" textAnchor="middle" fill="#f5e8c8" fontSize="8" fontWeight="600">
          {geographic ? 'N' : '↑'}
        </text>
        {geographic && (
          <g fill="#9b9c9c" fontSize="6" textAnchor="middle">
            <text x="50" y="32">
              E
            </text>
            <text x="30" y="53">
              S
            </text>
            <text x="10" y="32">
              W
            </text>
          </g>
        )}
        <path d="M30 17L36 32L30 29L24 32Z" fill="#edc479" />
        <path d="M30 44L24 32L30 35L36 32Z" fill="#e8e5dc" />
        <circle cx="30" cy="32" r="2" fill="#242427" />
      </svg>
    </button>
  );
}
