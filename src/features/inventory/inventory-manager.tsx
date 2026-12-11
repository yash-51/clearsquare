'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { PlotInventory, InventoryEvent } from '@/lib/supabase/database.types';
import type { InventoryPlot } from './plot-summary';
import { inventoryLabels, inventoryStatuses, inventoryColors, type InventoryStatus } from './model';
import {
  latestInventory,
  stageAvailability,
  availabilityMatches,
  type AvailabilityDrafts,
  type AvailabilitySaveResult,
} from './availability-editor';
import { saveAvailabilityBatch } from './batch-actions';
import { AvailabilityRow } from './availability-row';
import { AvailabilitySaveBar } from './availability-save-bar';
import styles from './inventory-editor.module.css';

export function InventoryManager({
  projectId,
  plots,
  inventory,
  events,
}: {
  projectId: string;
  plots: InventoryPlot[];
  inventory: PlotInventory[];
  events: InventoryEvent[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<InventoryStatus | ''>('');
  const [selected, setSelected] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<AvailabilityDrafts>({});
  const [acknowledged, setAcknowledged] = useState<PlotInventory[]>([]);
  const [notice, setNotice] = useState<AvailabilitySaveResult | null>(null);
  const [pending, startSaving] = useTransition();
  const selectAll = useRef<HTMLInputElement>(null);
  const saving = useRef(false);
  const byPlot = latestInventory(inventory, acknowledged);
  const matches = plots.filter((plot) =>
    availabilityMatches(plot, query, filter, byPlot.get(plot.plot_id)),
  );
  const changes = Object.values(drafts);
  const allSelected =
    matches.length > 0 && matches.every((plot) => selected.includes(plot.plot_id));
  const someSelected = matches.some((plot) => selected.includes(plot.plot_id));
  const visible = new Set(matches.map((plot) => plot.plot_id));
  const hiddenSelected = selected.filter((id) => !visible.has(id)).length;
  const conflict = changes.some(
    (change) => change.version !== (byPlot.get(change.plot_id)?.version ?? 0),
  );
  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);
  useEffect(() => {
    if (!changes.length) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [changes.length]);
  const stage = (ids: string[], status: InventoryStatus) => {
    setNotice(null);
    setDrafts((previous) => stageAvailability(previous, ids, status, byPlot));
  };
  function save() {
    if (!changes.length || conflict || saving.current) return;
    saving.current = true;
    setNotice(null);
    const submitted = changes.map(({ before: _before, ...change }) => change);
    startSaving(async () => {
      try {
        const result = await saveAvailabilityBatch({ project_id: projectId, changes: submitted });
        setAcknowledged((previous) => [...latestInventory(previous, result.inventory).values()]);
        setNotice(result);
        if (result.status === 'success') {
          setDrafts({});
          setSelected([]);
        } else {
          router.refresh();
        }
      } catch {
        setNotice({
          status: 'error',
          message:
            'The save could not be confirmed. Your changes are kept. Retry this save or reload to check the latest inventory.',
          inventory: [],
        });
      } finally {
        saving.current = false;
      }
    });
  }
  return (
    <div
      className={styles.manager}
      data-save-bar={selected.length > 0 || changes.length > 0 || Boolean(notice)}
    >
      <div className={styles.totals} aria-label="Saved availability totals">
        <button type="button" aria-pressed={!filter} onClick={() => setFilter('')}>
          <strong>{plots.length}</strong> All plots
        </button>
        {inventoryStatuses.map((status) => (
          <button
            type="button"
            key={status}
            aria-pressed={filter === status}
            onClick={() => setFilter(filter === status ? '' : status)}
          >
            <i style={{ background: inventoryColors[status] }} />
            <strong>
              {
                plots.filter((plot) => (byPlot.get(plot.plot_id)?.status ?? 'unknown') === status)
                  .length
              }
            </strong>
            {inventoryLabels[status]}
          </button>
        ))}
      </div>
      <section className={styles.plotPanel} aria-label="Edit plot availability">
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
            Filter status
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as InventoryStatus | '')}
            >
              <option value="">All statuses</option>
              {inventoryStatuses.map((status) => (
                <option key={status} value={status}>
                  {inventoryLabels[status]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={styles.listHeading}>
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
          <small>
            {matches.length} of {plots.length}
          </small>
        </div>
        <p className={styles.hint}>
          Choose a status in a row, or select several plots and apply one status. Save when ready.
        </p>
        <ul className={styles.rows}>
          {matches.map((plot) => (
            <AvailabilityRow
              key={plot.plot_id}
              plot={plot}
              inventory={byPlot.get(plot.plot_id)}
              draft={drafts[plot.plot_id]}
              selected={selected.includes(plot.plot_id)}
              pending={pending}
              events={events.filter((event) => event.plot_id === plot.plot_id)}
              onSelect={() =>
                setSelected((previous) =>
                  previous.includes(plot.plot_id)
                    ? previous.filter((id) => id !== plot.plot_id)
                    : [...previous, plot.plot_id],
                )
              }
              onStatus={(status) => stage([plot.plot_id], status)}
              onUndo={() =>
                setDrafts((previous) => {
                  const next = { ...previous };
                  delete next[plot.plot_id];
                  return next;
                })
              }
            />
          ))}
        </ul>
        {!matches.length && (
          <p className={styles.empty}>No plots match. Try another plot number or status.</p>
        )}
      </section>
      <p className={styles.footerHint}>
        On hold is a sales status, not a paid reservation. Counts and filters reflect saved
        availability.
      </p>
      <button
        type="button"
        className={styles.reload}
        disabled={pending}
        onClick={() => router.refresh()}
      >
        Reload latest inventory · keep unsaved choices
      </button>
      {(selected.length > 0 || changes.length > 0 || notice) && (
        <AvailabilitySaveBar
          selectedCount={selected.length}
          hiddenSelectedCount={hiddenSelected}
          changes={changes}
          labels={new Map(plots.map((plot) => [plot.plot_id, plot.label]))}
          pending={pending}
          conflict={conflict}
          notice={notice}
          onApply={(status) => stage(selected, status)}
          onClearSelection={() => setSelected([])}
          onDiscard={() => {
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
