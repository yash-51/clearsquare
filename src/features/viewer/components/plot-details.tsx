import { Bookmark, MessageCircle } from 'lucide-react';
import { areaLabels, areaText, type DisplayAreaUnit, type ViewerPlot } from '../model';
import { inventoryLabels, inventoryTime } from '@/features/inventory/model';
import { PlotOutline } from './plot-outline';
import styles from '../viewer.module.css';

export function PlotDetails({
  plot,
  yAxis,
  statusVisible = true,
  enquiriesVisible = true,
  sampleInventory = false,
  unit,
  netAreaSqFt,
  saved,
  outsideFilter,
  onSave,
  onEnquire,
}: {
  plot: ViewerPlot;
  yAxis: 'up' | 'down';
  statusVisible?: boolean;
  enquiriesVisible?: boolean;
  sampleInventory?: boolean;
  unit: DisplayAreaUnit;
  netAreaSqFt?: number;
  saved: boolean;
  outsideFilter: boolean;
  onSave: () => void;
  onEnquire: () => void;
}) {
  return (
    <>
      <div className={styles.plotMetrics}>
        <div>
          <small>Area</small>
          <strong>{areaText(plot, unit)}</strong>
        </div>
        {statusVisible && (
          <div>
            <small>Availability</small>
            <strong>{inventoryLabels[plot.status]}</strong>
          </div>
        )}
      </div>
      <dl className={styles.plotDimensions}>
        <dt>Dimensions from the plan</dt>
        <dd>
          <PlotOutline
            ring={plot.ring}
            label={plot.label}
            yAxis={yAxis}
            edgeMeasurements={plot.edgeMeasurements}
          />
        </dd>
        <dd>{plot.sourceDimensions || 'Dimensions unavailable'}</dd>
      </dl>
      {netAreaSqFt !== undefined && (
        <dl className={styles.plotDimensions}>
          <dt>Plot area excluding road</dt>
          <dd>{new Intl.NumberFormat('en-IN').format(netAreaSqFt)} sq ft</dd>
        </dl>
      )}
      <div className={styles.about}>
        <p>{plot.askingPrice ?? 'Price on request'}</p>
        <p>{plot.note || 'Additional plot details have not been supplied.'}</p>
        {unit !== 'are' && plot.sourceUnit !== unit && (
          <small>
            Converted from {plot.sourceArea} {areaLabels[plot.sourceUnit]} in the source plan.
          </small>
        )}
        {outsideFilter && (
          <p className={styles.filterNotice}>This plot is outside your current filters.</p>
        )}
        {statusVisible && (
          <p className={styles.disclosure}>
            {sampleInventory
              ? 'Local sample availability and price for UI review. Not a sales listing.'
              : `Availability updated: ${inventoryTime(plot.inventoryUpdatedAt)}`}
          </p>
        )}
      </div>
      <div className={styles.dialogActions}>
        <button className={styles.secondary} onClick={onSave} aria-pressed={saved}>
          <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Shortlisted' : 'Shortlist'}
        </button>
        {enquiriesVisible && (
          <button className={styles.primary} onClick={onEnquire}>
            <MessageCircle size={17} />
            Enquire
          </button>
        )}
      </div>
    </>
  );
}
