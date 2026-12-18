import { ArrowUpRight, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import {
  inventoryLabels,
  inventoryStatuses,
  type InventoryStatus,
} from '@/features/inventory/model';
import type { PlotSizePreset } from '../plot-size-presets';
import type { PlotStatusColors } from '../palette';
import { areaLabels, areaText, type DisplayAreaUnit, type ViewerPlot } from '../model';
import styles from '../viewer.module.css';
import chrome from '../viewer-chrome.module.css';

type Props = {
  mode: 'search' | 'filters';
  statusVisible?: boolean;
  unit: DisplayAreaUnit;
  sizePresets: PlotSizePreset[];
  sizeChoice: string;
  setSizeChoice: (value: string) => void;
  filtered: ViewerPlot[];
  query: string;
  min: string;
  max: string;
  savedOnly: boolean;
  invalidRange: boolean;
  statuses: InventoryStatus[];
  statusColors: PlotStatusColors;
  setStatuses: (value: InventoryStatus[]) => void;
  setQuery: (value: string) => void;
  setMin: (value: string) => void;
  setMax: (value: string) => void;
  setSavedOnly: (value: boolean) => void;
  onSelect: (id: string) => void;
  onMode: (value: 'search' | 'filters') => void;
  onApply: () => void;
};
export function PlotBrowser({
  mode,
  statusVisible = true,
  unit,
  sizePresets,
  sizeChoice,
  setSizeChoice,
  filtered,
  query,
  min,
  max,
  savedOnly,
  invalidRange,
  statuses,
  statusColors,
  setStatuses,
  setQuery,
  setMin,
  setMax,
  setSavedOnly,
  onSelect,
  onMode,
  onApply,
}: Props) {
  return (
    <>
      {mode === 'search' && (
        <>
          <label className={styles.field}>
            Plot number or reference
            <div className={styles.inputWrap}>
              <Search size={17} />
              <input
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search, e.g. 120"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered.length && !invalidRange)
                    onSelect(filtered[0].id);
                }}
              />
            </div>
          </label>
          <div className={styles.resultMeta}>
            <span>
              {filtered.length} matching {filtered.length === 1 ? 'plot' : 'plots'}
            </span>
            <button onClick={() => onMode('filters')}>
              Filters <SlidersHorizontal size={14} />
            </button>
          </div>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={savedOnly}
              onChange={(e) => setSavedOnly(e.target.checked)}
            />{' '}
            Shortlisted only
          </label>
          {invalidRange ? (
            <p role="alert">Check the area range in Filters.</p>
          ) : filtered.length ? (
            <ul className={styles.results}>
              {filtered.map((p) => (
                <li key={p.id}>
                  <button onClick={() => onSelect(p.id)}>
                    <span>
                      <strong>{p.label}</strong>
                      <small>
                        {p.kind === 'group' ? 'Combined parcel' : 'Plot'}
                        {statusVisible && <> · {inventoryLabels[p.status]}</>}
                      </small>
                    </span>
                    <span>
                      {areaText(p, unit)}
                      <ChevronRight size={16} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>No plots match. Adjust the search or filters.</p>
          )}
        </>
      )}
      {mode === 'filters' && (
        <>
          {statusVisible && (
            <fieldset className={chrome.statusFilters}>
              <legend>Availability</legend>
              <button aria-pressed={!statuses.length} onClick={() => setStatuses([])}>
                All plots
              </button>
              {inventoryStatuses.map((status) => (
                <button
                  key={status}
                  aria-pressed={statuses.includes(status)}
                  onClick={() =>
                    setStatuses(
                      statuses.includes(status)
                        ? statuses.filter((s) => s !== status)
                        : [...statuses, status],
                    )
                  }
                >
                  <i style={{ background: statusColors[status] }} />
                  {inventoryLabels[status]}
                </button>
              ))}
            </fieldset>
          )}
          <fieldset className={chrome.statusFilters}>
            <legend>Plot area</legend>
            <button type="button" aria-pressed={sizeChoice === 'any'} onClick={() => setSizeChoice('any')}>
              Any size
            </button>
            {sizePresets.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={sizeChoice === id} onClick={() => setSizeChoice(id)}>
                {label}
              </button>
            ))}
            <button type="button" aria-pressed={sizeChoice === 'custom'} onClick={() => setSizeChoice('custom')}>
              Custom range
            </button>
          </fieldset>
          {sizeChoice === 'custom' && (
            <>
              <p className={styles.muted}>Area in {areaLabels[unit]}</p>
              <div className={styles.range}>
                <label className={styles.field}>
                  Minimum area
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={min}
                    onChange={(e) => setMin(e.target.value)}
                    placeholder="No minimum"
                  />
                </label>
                <label className={styles.field}>
                  Maximum area
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={max}
                    onChange={(e) => setMax(e.target.value)}
                    placeholder="No maximum"
                  />
                </label>
              </div>
            </>
          )}
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={savedOnly}
              onChange={(e) => setSavedOnly(e.target.checked)}
            />{' '}
            Show shortlisted plots only
          </label>
          {statusVisible && (
            <p className={styles.muted}>
              Availability reflects the latest saved team update. Confirm with the developer before
              booking.
            </p>
          )}
          {invalidRange && (
            <p role="alert" className={styles.error}>
              Enter a valid range with minimum no greater than maximum.
            </p>
          )}
          <div className={styles.dialogActions}>
            <button
              className={styles.secondary}
              onClick={() => {
                setSizeChoice('any');
                setMin('');
                setMax('');
                setSavedOnly(false);
                setQuery('');
                setStatuses([]);
              }}
            >
              Reset filters
            </button>
            <button className={styles.primary} disabled={invalidRange} onClick={() => onApply()}>
              Show {filtered.length} {filtered.length === 1 ? 'plot' : 'plots'}{' '}
              <ArrowUpRight size={17} />
            </button>
          </div>
        </>
      )}
    </>
  );
}
