import test from 'node:test';
import assert from 'node:assert/strict';
import { selectLayoutPlots } from '../src/features/inventory/layout-selection';
const layout = (id: string, status: string) => ({ revision: { id, status }, plots: [id] });
test('scoped layout reads start while roles are pending but cannot return before authorization', async () => {
  let authorize!: (value: boolean) => void, started!: (value: void) => void;
  const access = new Promise<boolean>((resolve) => {
    authorize = resolve;
  });
  const reading = new Promise<void>((resolve) => {
    started = resolve;
  });
  let complete = false;
  const result = selectLayoutPlots(
    access,
    async () => {
      started();
      return layout('new', 'ready_for_review');
    },
    async () => layout('old', 'reviewed'),
  );
  result.then(() => {
    complete = true;
  });
  await reading;
  assert.equal(complete, false);
  authorize(false);
  assert.deepEqual(await result, layout('old', 'reviewed'));
});
test('sales never receive a newer unreviewed schedule; managers may review validated drafts', async () => {
  const latest = async () => layout('new', 'ready_for_review');
  assert.deepEqual(
    (await selectLayoutPlots(Promise.resolve(true), latest, async () => null)).plots,
    ['new'],
  );
  assert.deepEqual(await selectLayoutPlots(Promise.resolve(false), latest, async () => null), {
    revision: null,
    plots: [],
  });
  assert.deepEqual(
    (
      await selectLayoutPlots(
        Promise.resolve(false),
        async () => layout('ok', 'reviewed'),
        async () => {
          throw Error('unneeded fallback');
        },
      )
    ).plots,
    ['ok'],
  );
  await assert.rejects(
    selectLayoutPlots(Promise.reject(Error('Access denied')), latest, async () => null),
    /Access denied/,
  );
});
