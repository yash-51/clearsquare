import { ArrowUpRight, Ruler, X } from 'lucide-react';
import { inventoryLabels } from '@/features/inventory/model';
import { areaText, type DisplayAreaUnit, type ViewerPlot } from '../model';
import styles from '../plot-card.module.css';
import { PlotOutline } from './plot-outline';

export function PlotCard({
  plot,
  yAxis,
  showDetails = false,
  statusVisible = true,
  unit,
  onClose,
  onDetails,
}: {
  plot: ViewerPlot;
  yAxis: 'up' | 'down';
  showDetails?: boolean;
  statusVisible?: boolean;
  unit: DisplayAreaUnit;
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
      <div className={styles.outline}>
        <PlotOutline
          ring={plot.ring}
          label={plot.label}
          yAxis={yAxis}
          edgeMeasurements={plot.edgeMeasurements}
        />
      </div>
      {plot.sourceDimensions && !plot.edgeMeasurements?.length && (
        <div className={styles.dimensions}>
          <Ruler size={14} aria-hidden="true" />
          <span className="sr-only">Plot dimensions </span>
          <span className={styles.dimensionText} title={plot.sourceDimensions}>
            {plot.sourceDimensions}
          </span>
        </div>
      )}
      <small>{plot.askingPrice ?? 'Price on request'}</small>
      {showDetails && (
        <footer>
          <button className={styles.detailsButton} onClick={onDetails}>
            View details <ArrowUpRight size={15} />
          </button>
        </footer>
      )}
    </section>
  );
}
