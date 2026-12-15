import { ArrowUpRight, Bookmark, Ruler, X } from 'lucide-react';
import { inventoryLabels } from '@/features/inventory/model';
import { areaText, type DisplayAreaUnit, type ViewerPlot } from '../model';
import { roadShareAreaLabel } from '../project-plot-areas';
import styles from '../plot-card.module.css';

export function PlotCard({
  plot,
  statusVisible = true,
  unit,
  saved,
  onSave,
  onClose,
  onDetails,
}: {
  plot: ViewerPlot;
  statusVisible?: boolean;
  unit: DisplayAreaUnit;
  saved: boolean;
  onSave: () => void;
  onClose: () => void;
  onDetails: () => void;
}) {
  return (
    <section
      className={styles.card}
      aria-label={`Plot ${plot.label} summary`}
      onClick={(e) => e.stopPropagation()}
    >
      <header>
        <strong>Plot {plot.label}</strong>
        <button onClick={onClose} aria-label="Dismiss plot summary">
          <X size={18} />
        </button>
      </header>
      {statusVisible && <span className={styles.status}>{inventoryLabels[plot.status]}</span>}
      <p>{areaText(plot, unit)}</p>
      {unit === 'are' && plot.sourceArea != null && <small>{roadShareAreaLabel}</small>}
      {plot.sourceDimensions && (
        <div className={styles.dimensions}>
          <Ruler size={14} aria-hidden="true" />
          <span className="sr-only">Plot dimensions </span>
          <span className={styles.dimensionText} title={plot.sourceDimensions}>
            {plot.sourceDimensions}
          </span>
        </div>
      )}
      <small>{plot.askingPrice ?? 'Price on request'}</small>
      <footer>
        <button onClick={onDetails}>
          View details <ArrowUpRight size={15} />
        </button>
        <button
          onClick={onSave}
          aria-label={saved ? 'Remove plot from shortlist' : 'Shortlist plot'}
          aria-pressed={saved}
        >
          <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </footer>
    </section>
  );
}
