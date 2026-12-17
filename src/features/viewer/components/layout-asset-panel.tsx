'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { layoutAssetCatalog, maxGrassAreas } from '../layout-decoration';
import type { useLayoutAssets } from './use-layout-assets';
import styles from './buyer-layout-studio.module.css';

type Editor = ReturnType<typeof useLayoutAssets>;

export function LayoutAssetPanel({
  editor,
  unavailable,
  onClose,
}: {
  editor: Editor;
  unavailable: boolean;
  onClose: () => void;
}) {
  const { drawing, feedback, section, saving } = editor;
  const [collapsed, setCollapsed] = useState(false);
  return (
    <section className={styles.assets} aria-label="Layout asset library">
      <header>
        <h2>Asset library</h2>
        <div className={styles.row}>
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand asset tools' : 'Collapse asset tools'}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
          <button type="button" aria-label="Close asset library" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      {!collapsed && (
        <>
          <fieldset disabled={saving}>
            <div className={styles.sections} aria-label="Asset tools">
              {(['roads', 'trees', 'objects'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={section === name}
                  onClick={() => editor.switchSection(name)}
                >
                  {name === 'roads' ? 'Roads' : name === 'trees' ? 'Trees' : 'Objects'}
                </button>
              ))}
            </div>
            {section === 'roads' && <RoadTools editor={editor} />}
            {section === 'trees' && <TreeTools editor={editor} />}
            {section === 'objects' && <ObjectTools editor={editor} />}
          </fieldset>
          <footer className={styles.assetFooter}>
            {unavailable && <p>Saving requires the Supabase asset library migration.</p>}
            {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
            <div className={styles.row}>
              <button
                type="button"
                disabled={saving || !editor.undoDraft || Boolean(drawing)}
                onClick={editor.undo}
              >
                Undo last edit
              </button>
              <button
                type="button"
                className={styles.save}
                disabled={!editor.dirty || unavailable || saving || Boolean(drawing)}
                onClick={editor.save}
              >
                {saving ? 'Saving…' : 'Save assets'}
              </button>
            </div>
            {editor.dirty && <small>Unsaved changes</small>}
            {section === 'trees' && (
              <small>{editor.capacity} places left for trees and other objects</small>
            )}
          </footer>
        </>
      )}
    </section>
  );
}

function RoadTools({ editor }: { editor: Editor }) {
  const { draft, drawing, label, labelValid, roads } = editor;
  const addingLabel = drawing?.kind === 'label';
  return (
    <>
      {(!drawing || addingLabel) && (
        <div className={styles.row}>
          <label className={styles.grow}>
            Road width
            <input
              type="text"
              inputMode="decimal"
              maxLength={6}
              value={editor.width}
              onChange={(event) => editor.setWidth(event.target.value)}
            />
          </label>
          <label>
            Unit
            <select
              value={editor.unit}
              onChange={(event) => editor.setUnit(event.target.value === 'M' ? 'M' : 'FT')}
            >
              <option value="FT">ft</option>
              <option value="M">m</option>
            </select>
          </label>
        </div>
      )}
      {addingLabel && (
        <p>
          Click a straight part of the road. The label snaps to its centre and follows its angle.
        </p>
      )}
      {(drawing?.kind === 'marking' || drawing?.kind === 'centre') && (
        <>
          <p>
            {drawing.kind === 'centre'
              ? !editor.points.length
                ? 'Click where the centred marking starts.'
                : editor.points.length === 1
                  ? 'Click where it ends on the same straight section.'
                  : editor.centreMarking
                    ? 'Drag either endpoint to adjust the snapped preview.'
                    : 'No shared centreline here. Pick two points on the same straight road section.'
              : 'Click exactly where the marking should go. Add or drag a point at each bend.'}
          </p>
          <button
            type="button"
            disabled={
              editor.points.length < 2 || (drawing.kind === 'centre' && !editor.centreMarking)
            }
            onClick={editor.finish}
          >
            Add marking
          </button>
        </>
      )}
      {drawing ? (
        <DrawingActions editor={editor} />
      ) : (
        <>
          {label ? (
            <>
              <div className={styles.row}>
                <button type="button" disabled={!labelValid} onClick={editor.updateLabel}>
                  Update width
                </button>
                <button type="button" disabled={!labelValid} onClick={() => editor.start('label')}>
                  Reposition
                </button>
              </div>
              <div className={styles.row}>
                <button
                  type="button"
                  disabled={!labelValid || (draft.roadLabels?.length ?? 0) >= 24}
                  onClick={() => {
                    editor.select('');
                    editor.start('label');
                  }}
                >
                  Place another label
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor.commit(
                      {
                        ...draft,
                        roadLabels: draft.roadLabels?.filter(({ id }) => id !== label.id),
                      },
                      'Road label removed.',
                    );
                    editor.select('');
                  }}
                >
                  Delete label
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              disabled={!labelValid || !roads.length || (draft.roadLabels?.length ?? 0) >= 24}
              onClick={() => editor.start('label')}
            >
              Place road label
            </button>
          )}
          {Boolean(draft.roadLabels?.length) && (
            <label>
              Road labels
              <select
                value={label?.id ?? ''}
                onChange={(event) => editor.select(event.target.value)}
              >
                <option value="">Select a road label</option>
                {draft.roadLabels?.map(({ id, text }, i) => (
                  <option key={id} value={id}>
                    {text} · {i + 1}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className={styles.row} aria-label="Add road markings">
            <button
              type="button"
              disabled={!roads.length || (draft.roadMarkings?.length ?? 0) >= 24}
              onClick={() => editor.start('centre')}
            >
              Centre marking
            </button>
            <button
              type="button"
              disabled={!roads.length || (draft.roadMarkings?.length ?? 0) >= 24}
              onClick={() => editor.start('marking')}
            >
              Freehand marking
            </button>
          </div>
          <details className={styles.options}>
            <summary>
              Road markings{draft.roadMarkings?.length ? ` (${draft.roadMarkings.length})` : ''}
            </summary>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={draft.automaticRoadMarkings !== false}
                onChange={(event) =>
                  editor.commit({ ...draft, automaticRoadMarkings: event.target.checked })
                }
              />
              Automatic road markings
            </label>
            {draft.roadMarkings?.map((line, i) => (
              <div className={styles.row} key={line.id}>
                <span>Marking {i + 1}</span>
                <button
                  type="button"
                  aria-label={`Remove marking ${i + 1}`}
                  onClick={() =>
                    editor.commit({
                      ...draft,
                      roadMarkings: draft.roadMarkings?.filter(({ id }) => id !== line.id),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </details>
        </>
      )}
    </>
  );
}

function DrawingActions({ editor }: { editor: Editor }) {
  return (
    <div className={styles.row}>
      {editor.points.length > 0 && (
        <button type="button" onClick={editor.undoPoint}>
          Undo point
        </button>
      )}
      <button type="button" onClick={editor.cancel}>
        Cancel
      </button>
    </div>
  );
}

function TreeSize({
  value,
  onChange,
}: {
  value: number | undefined;
  onChange: (size: number) => void;
}) {
  const sizes = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  if (value != null && !sizes.includes(value)) sizes.push(value);
  return (
    <label>
      Tree size
      <select value={value ?? ''} onChange={(event) => onChange(Number(event.target.value))}>
        {value == null && (
          <option value="" disabled>
            Mixed sizes
          </option>
        )}
        {sizes
          .sort((a, b) => a - b)
          .map((size) => (
            <option value={size} key={size}>
              {Math.round(size * 100)}%
            </option>
          ))}
      </select>
    </label>
  );
}

function TreeTools({ editor }: { editor: Editor }) {
  const { draft, row, rows, drawing, twoPoints, capacity, previewTrees, treeSelectionCount } =
    editor;
  if (drawing?.kind === 'tree')
    return (
      <>
        <p>Click an open spot to plant a tree. Keep clicking to plant more.</p>
        <TreeSize value={editor.newTreeScale} onChange={editor.setNewTreeScale} />
        <button type="button" onClick={editor.cancel}>
          Done planting
        </button>
      </>
    );
  if (drawing?.kind === 'row')
    return (
      <>
        <p>
          {!editor.points.length
            ? 'Click where the row starts.'
            : !twoPoints
              ? 'Click where the row ends.'
              : 'Drag either endpoint to fine-tune the preview.'}
        </p>
        <div className={styles.row}>
          <label>
            Trees in row
            <select
              value={Math.min(editor.treeCount, capacity, 30)}
              onChange={(event) => editor.setTreeCount(Number(event.target.value))}
            >
              {Array.from({ length: Math.min(capacity, 30) - 1 }, (_, i) => i + 2).map((count) => (
                <option key={count}>{count}</option>
              ))}
            </select>
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={editor.snapRows}
              onChange={(event) => editor.setSnapRows(event.target.checked)}
            />
            Snap to road
          </label>
        </div>
        <TreeSize value={editor.newTreeScale} onChange={editor.setNewTreeScale} />
        {twoPoints && (
          <>
            <p role="status">
              {previewTrees.length} of {Math.min(editor.treeCount, capacity)} trees fit.
              {editor.snapped ? ' Aligned with the road.' : ' Blocked spots are skipped.'}
            </p>
            <div className={styles.row}>
              <button type="button" onClick={editor.align} disabled={!editor.roads.length}>
                Align to road
              </button>
              <button type="button" disabled={previewTrees.length < 2} onClick={editor.finish}>
                Add tree row
              </button>
            </div>
          </>
        )}
        <DrawingActions editor={editor} />
      </>
    );
  if (drawing?.kind === 'move')
    return (
      <>
        <p>Click the new centre for this row. Its spacing and angle will stay the same.</p>
        <DrawingActions editor={editor} />
      </>
    );
  return (
    <>
      <div className={styles.row}>
        <button type="button" onClick={() => editor.start('tree')} disabled={capacity < 1}>
          Plant tree
        </button>
        <button type="button" onClick={() => editor.start('row')} disabled={capacity < 2}>
          Draw tree row
        </button>
      </div>
      {treeSelectionCount > 0 ? (
        <>
          <p role="status">
            {treeSelectionCount} {treeSelectionCount === 1 ? 'tree' : 'trees'} selected
          </p>
          <TreeSize value={editor.selectionScale} onChange={editor.updateTrees} />
          <div className={styles.row}>
            <button
              className={styles.assetDelete}
              type="button"
              onClick={() => editor.updateTrees(0)}
            >
              {row ? 'Delete row' : `Delete selected (${treeSelectionCount})`}
            </button>
            <button type="button" onClick={() => editor.select('')}>
              Clear selection
            </button>
          </div>
          {editor.canGroupTrees && (
            <button type="button" onClick={editor.groupTrees}>
              Group as row
            </button>
          )}
        </>
      ) : (
        <p>Click trees on the map to select them. Click again to deselect.</p>
      )}
      {rows.length > 0 && (
        <label>
          Tree rows
          <select value={row?.id ?? ''} onChange={(event) => editor.select(event.target.value)}>
            <option value="">Select a row</option>
            {rows.map(({ id, name, trees }) => (
              <option value={id} key={id}>
                {name} · {trees.length} trees
              </option>
            ))}
          </select>
        </label>
      )}
      {row && (
        <button type="button" onClick={() => editor.start('move')}>
          Move row
        </button>
      )}
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={draft.automaticTrees}
          onChange={(event) => {
            editor.select('');
            editor.commit({ ...draft, automaticTrees: event.target.checked });
          }}
        />
        Automatic roadside trees
      </label>
    </>
  );
}

function ObjectTools({ editor }: { editor: Editor }) {
  const { draft, drawing, object, kind, capacity } = editor;
  if (drawing?.kind === 'grass')
    return (
      <>
        <p>Click the corners of the grass area in order. Finish to close the outline.</p>
        <button type="button" disabled={editor.points.length < 3} onClick={editor.finish}>
          Finish grass area
        </button>
        <DrawingActions editor={editor} />
      </>
    );
  if (drawing?.kind === 'shrub')
    return (
      <>
        <p>Choose an open spot to place {layoutAssetCatalog[kind].toLowerCase()}.</p>
        <DrawingActions editor={editor} />
      </>
    );
  return (
    <>
      <button
        type="button"
        disabled={(draft.grassAreas?.length ?? 0) >= maxGrassAreas}
        onClick={() => editor.start('grass')}
      >
        Draw grass area
      </button>
      {Boolean(draft.grassAreas?.length) && (
        <details>
          <summary>Grass areas</summary>
          {draft.grassAreas?.map(({ id }, i) => (
            <button
              key={id}
              type="button"
              onClick={() =>
                editor.commit({
                  ...draft,
                  grassAreas: draft.grassAreas?.filter((area) => area.id !== id),
                })
              }
            >
              Remove grass area {i + 1}
            </button>
          ))}
        </details>
      )}
      <label>
        Asset type
        <select
          value={kind}
          onChange={(event) => editor.setKind(event.target.value as typeof kind)}
        >
          {Object.entries(layoutAssetCatalog).map(([value, name]) => (
            <option value={value} key={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={!editor.objectStartRing || capacity < 1}
        onClick={editor.addObject}
      >
        {kind === 'oak' ? 'Place oak' : kind === 'shrub' ? 'Place shrub cluster' : 'Add to map'}
      </button>
      {draft.placed.length > 0 && (
        <label>
          Placed asset
          <select value={object?.id ?? ''} onChange={(event) => editor.select(event.target.value)}>
            <option value="">Select an asset</option>
            {draft.placed.map(({ id, kind }, i) => (
              <option key={id} value={id}>
                {layoutAssetCatalog[kind]} {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      {object && (
        <>
          <label>
            Rotation ({object.rotation}°)
            <input
              type="range"
              min="-180"
              max="180"
              step="5"
              value={object.rotation}
              onChange={(event) =>
                editor.editObject(object.id, { rotation: Number(event.target.value) })
              }
            />
          </label>
          <label>
            Size ({object.scale}×)
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.05"
              value={object.scale}
              onChange={(event) =>
                editor.editObject(object.id, { scale: Number(event.target.value) })
              }
            />
          </label>
          <button type="button" onClick={() => editor.removeAssets([object.id], 'Asset removed.')}>
            Remove {layoutAssetCatalog[object.kind].toLowerCase()}
          </button>
        </>
      )}
      <p>Drag a marker to move its asset.</p>
    </>
  );
}
