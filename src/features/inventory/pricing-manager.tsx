'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { PlotPrice } from '@/lib/supabase/database.types';
import { matchesPlotQuery, type InventoryPlot } from './plot-summary';
import {
  latestPrices,
  priceDraftChanged,
  priceDraftChanges,
  stagePrice,
  type PriceDrafts,
} from './pricing-editor';
import { exportPriceCsv, parsePriceCsv } from './pricing-csv';
import { type PriceChange } from './pricing-model';
import { savePricingBatch, type PricingSaveResult } from './pricing-batch-actions';
import { PricingRow } from './pricing-row';
import { PricingSaveBar } from './pricing-save-bar';
import styles from './inventory-editor.module.css';
import pricesStyle from './pricing.module.css';
import workspace from '@/features/dashboard/workspace.module.css';

export function PricingManager({
  projectId,
  plots,
  prices,
  canManage,
}: {
  projectId: string;
  plots: InventoryPlot[];
  prices: PlotPrice[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [rawDrafts, setDrafts] = useState<PriceDrafts>({});
  const [acknowledged, setAcknowledged] = useState<PlotPrice[]>([]);
  const [notice, setNotice] = useState<PricingSaveResult | null>(null);
  const [pending, startSaving] = useTransition();
  const batch = useRef<{ fingerprint: string; key: string } | null>(null);
  const saving = useRef(false),
    importSequence = useRef(0),
    selectAll = useRef<HTMLInputElement>(null);
  const byPlot = latestPrices(prices, acknowledged);
  const currentPrices = useRef(byPlot);
  useEffect(() => {
    currentPrices.current = byPlot;
  }, [byPlot]);
  const drafts = Object.fromEntries(
    Object.entries(rawDrafts).filter(
      ([id, draft]) => priceDraftChanged(draft) || draft.version === (byPlot.get(id)?.version ?? 0),
    ),
  );
  const { changes, errors } = priceDraftChanges(drafts);
  const errorCount = Object.keys(errors).length,
    dirtyCount = changes.length + errorCount;
  const matches = plots.filter(
    (plot) =>
      matchesPlotQuery(plot, query) &&
      (filter === 'all' ||
        (byPlot.get(plot.plot_id)?.amount_paise == null
          ? filter === 'request'
          : filter === 'priced')),
  );
  const visible = new Set(matches.map((plot) => plot.plot_id));
  const hiddenSelected = selected.filter((id) => !visible.has(id)).length;
  const allSelected =
    matches.length > 0 && matches.every((plot) => selected.includes(plot.plot_id));
  const someSelected = matches.some((plot) => selected.includes(plot.plot_id));
  const conflict = Object.entries(drafts).some(
    ([id, draft]) => priceDraftChanged(draft) && draft.version !== (byPlot.get(id)?.version ?? 0),
  );
  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);
  useEffect(() => {
    if (!dirtyCount) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirtyCount]);
  function stage(ids: string[], amount: string, basis: PriceChange['basis']) {
    importSequence.current++;
    setNotice(null);
    setDrafts((previous) =>
      ids.reduce((next, id) => stagePrice(next, id, amount, basis, byPlot.get(id)), previous),
    );
  }
  function save() {
    if (!changes.length || errorCount || conflict || saving.current) return;
    importSequence.current++;
    const fingerprint = JSON.stringify(changes);
    if (batch.current?.fingerprint !== fingerprint)
      batch.current = { fingerprint, key: crypto.randomUUID() };
    const requestKey = batch.current.key;
    saving.current = true;
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await savePricingBatch({
          project_id: projectId,
          request_key: requestKey,
          changes,
        });
        setAcknowledged((previous) => [...latestPrices(previous, result.prices).values()]);
        setNotice(result);
        if (result.status === 'success') {
          setDrafts({});
          setSelected([]);
          batch.current = null;
        } else {
          router.refresh();
        }
      } catch {
        setNotice({
          status: 'error',
          message:
            'The save could not be confirmed. Your choices are kept. Retry or reload to check the latest prices.',
          prices: [],
        });
      } finally {
        saving.current = false;
      }
    });
  }
  const requestCount = plots.filter(
    (plot) => byPlot.get(plot.plot_id)?.amount_paise == null,
  ).length;
  return (
    <div
      className={styles.manager}
      data-save-bar={canManage && (selected.length > 0 || dirtyCount > 0 || Boolean(notice))}
    >
      <div className={styles.totals} aria-label="Saved price totals">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          <strong>{plots.length}</strong> All plots
        </button>
        <button
          type="button"
          aria-pressed={filter === 'priced'}
          onClick={() => setFilter('priced')}
        >
          <strong>{plots.length - requestCount}</strong> Price added
        </button>
        <button
          type="button"
          aria-pressed={filter === 'request'}
          onClick={() => setFilter('request')}
        >
          <strong>{requestCount}</strong> Price on request
        </button>
      </div>
      {!canManage && (
        <p className={styles.hint}>
          Your developer manages prices. Your sales account has read-only access.
        </p>
      )}
      <section className={styles.plotPanel} aria-label="Plot prices">
        <div className={styles.toolbar}>
          <label>
            Find a plot
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Plot number"
            />
          </label>
          <label>
            Filter prices
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">All prices</option>
              <option value="priced">Price added</option>
              <option value="request">Price on request</option>
            </select>
          </label>
        </div>
        <div className={styles.listHeading}>
          {canManage ? (
            <label className={styles.checkbox}>
              <input
                ref={selectAll}
                type="checkbox"
                checked={allSelected}
                disabled={pending || !matches.length}
                aria-label={`Select all ${matches.length} matching plots`}
                onChange={() =>
                  setSelected((previous) =>
                    allSelected
                      ? previous.filter((id) => !visible.has(id))
                      : [...new Set([...previous, ...visible])],
                  )
                }
              />
              <span>Select matching plots</span>
            </label>
          ) : (
            <strong>Saved asking prices</strong>
          )}
          <small>
            {matches.length} of {plots.length}
          </small>
        </div>
        {canManage && (
          <p className={styles.hint}>
            Edit a row or select several plots. Blank amounts mean Price on request. Save when
            ready.
          </p>
        )}
        <ul className={styles.rows}>
          {matches.map((plot) => (
            <PricingRow
              key={plot.plot_id}
              plot={plot}
              saved={byPlot.get(plot.plot_id)}
              draft={drafts[plot.plot_id]}
              editable={canManage}
              selected={selected.includes(plot.plot_id)}
              pending={pending}
              dirty={Boolean(drafts[plot.plot_id] && priceDraftChanged(drafts[plot.plot_id]))}
              error={errors[plot.plot_id]}
              onSelect={() =>
                setSelected((previous) =>
                  previous.includes(plot.plot_id)
                    ? previous.filter((id) => id !== plot.plot_id)
                    : [...previous, plot.plot_id],
                )
              }
              onChange={(amount, basis) => stage([plot.plot_id], amount, basis)}
              onUndo={() => {
                importSequence.current++;
                setDrafts((previous) => {
                  const next = { ...previous };
                  delete next[plot.plot_id];
                  return next;
                });
              }}
            />
          ))}
        </ul>
        {!matches.length && (
          <p className={styles.empty}>No plots match. Try another number or price filter.</p>
        )}
      </section>
      {canManage && (
        <details className={pricesStyle.csv}>
          <summary>CSV import / export</summary>
          <p>
            Export saved prices, edit amounts and units, then import to review. Keep plot IDs,
            labels and versions unchanged. Blank amounts clear a price.
          </p>
          <button
            type="button"
            className={workspace.secondaryButton}
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([exportPriceCsv(plots, [...byPlot.values()])], {
                  type: 'text/csv;charset=utf-8',
                }),
              );
              const link = document.createElement('a');
              link.href = url;
              link.download = 'plot-prices.csv';
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Export saved prices
          </button>
          <label>
            Import price CSV
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={pending}
              onChange={async (event) => {
                const input = event.currentTarget,
                  file = input.files?.[0];
                if (!file) return;
                const sequence = ++importSequence.current;
                try {
                  if (file.size > 100000) throw new Error('CSV must be smaller than 100 KB.');
                  const rows = parsePriceCsv(await file.text(), plots);
                  if (sequence !== importSequence.current) return;
                  setDrafts((previous) =>
                    rows.reduce(
                      (next, row) =>
                        stagePrice(
                          next,
                          row.plot_id,
                          row.amount_paise === null ? '' : (row.amount_paise / 100).toFixed(2),
                          row.basis,
                          currentPrices.current.get(row.plot_id),
                          row.version,
                        ),
                      previous,
                    ),
                  );
                  setNotice({
                    status: 'success',
                    message: `Imported ${rows.length} rows for review. Nothing has been saved.`,
                    prices: [],
                  });
                } catch (error) {
                  if (sequence === importSequence.current)
                    setNotice({ status: 'error', message: (error as Error).message, prices: [] });
                } finally {
                  input.value = '';
                }
              }}
            />
          </label>
        </details>
      )}
      <button
        type="button"
        className={styles.reload}
        disabled={pending}
        onClick={() => router.refresh()}
      >
        Reload latest prices · keep unsaved choices
      </button>
      {canManage && (selected.length > 0 || dirtyCount > 0 || notice) && (
        <PricingSaveBar
          selectedCount={selected.length}
          hiddenSelected={hiddenSelected}
          changes={changes}
          drafts={drafts}
          labels={new Map(plots.map((plot) => [plot.plot_id, plot.label]))}
          errorCount={errorCount}
          pending={pending}
          conflict={conflict}
          notice={notice}
          onApply={(amount, basis) => stage(selected, amount, basis)}
          onClearSelection={() => setSelected([])}
          onDiscard={() => {
            importSequence.current++;
            setDrafts({});
            setNotice(null);
          }}
          onSave={save}
          onDismiss={() => setNotice(null)}
        />
      )}
    </div>
  );
}
