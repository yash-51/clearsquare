import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { formatInventoryTime } from '../src/features/viewer/inventory-time';

test('inventory time uses the project clock across midnight and noon', () => {
  assert.equal(formatInventoryTime('2026-11-21T04:30:00Z'), '10:00 am');
  assert.equal(formatInventoryTime('2026-11-20T18:30:00Z'), '12:00 am');
  assert.equal(formatInventoryTime('2026-11-21T06:30:00Z'), '12:00 pm');
  assert.equal(formatInventoryTime('2026-11-21T10:00:00+05:30'), '10:00 am');
  assert.equal(formatInventoryTime(null), null);
  assert.equal(formatInventoryTime('invalid'), null);
});

test('server and browser host timezones cannot change the initial freshness text', () => {
  const moduleUrl = new URL('../src/features/viewer/inventory-time.ts', import.meta.url).href;
  const script = `import * as inventoryTime from ${JSON.stringify(moduleUrl)};
    const { formatInventoryTime } = inventoryTime.default ?? inventoryTime;
    process.stdout.write(formatInventoryTime('2026-11-21T04:30:00Z'));`;
  for (const timeZone of ['UTC', 'Asia/Kolkata', 'America/Los_Angeles']) {
    assert.equal(
      execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script], {
        encoding: 'utf8',
        env: { ...process.env, TZ: timeZone },
      }),
      '10:00 am',
    );
  }
});
