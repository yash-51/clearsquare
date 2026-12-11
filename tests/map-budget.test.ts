import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { budgetSchema } from '../src/features/maps/usage-model';

const db = new PGlite();
const admin = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
before(async () => {
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    grant usage on schema auth,public to anon,authenticated;
    grant execute on function auth.uid() to anon,authenticated;
  `);
  for (const file of [
    '202611110001_foundation',
    '202611140006_map_preview_budget',
    '202611140007_map_budget_lock_clock',
    '202611140010_configurable_map_allowance',
  ]) {
    await db.exec(
      await readFile(new URL(`../supabase/migrations/${file}.sql`, import.meta.url), 'utf8'),
    );
  }
  await db.exec(`insert into auth.users(id) values('${admin}'),('${other}');
    insert into public.platform_admins(user_id) values('${admin}');
    update private.map_preview_budget set enabled=true,day_used=2000,day_limit=2000;`);
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611140011_map_usage_categories.sql', import.meta.url),
      'utf8',
    ),
  );
  // The public RPC already exists when the burst migration replaces it on a real database.
  await db.exec(`
    create function public.reserve_published_map_request(public_key uuid, edition_id uuid, request_kind text)
    returns jsonb language sql as $$ select null::jsonb $$;
  `);
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202612100025_map_request_burst.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202612110037_map_request_limit.sql', import.meta.url),
      'utf8',
    ),
  );
});
after(() => db.close());

async function identify(id: string | null = admin) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,true)", [id ?? '']);
  await db.exec(`set local role ${id ? 'authenticated' : 'anon'}`);
}
async function transaction(run: () => Promise<void>) {
  await db.exec('begin');
  try {
    await run();
  } finally {
    await db.exec('rollback');
  }
}
async function budget(operation = 'status', kind: string | null = null) {
  const result = await db.query<{ value: unknown }>(
    'select public.map_preview_budget($1,$2) as value',
    [operation, kind],
  );
  return budgetSchema.parse(result.rows[0].value);
}
test('migration preserves historical usage and status checks do not consume category slots', () =>
  transaction(async () => {
    await identify();
    const first = await budget(),
      second = await budget();
    assert.equal(first.day_used, 2000);
    assert.equal(first.unclassified_used, 2000);
    assert.equal(first.minute_limit, 600);
    assert.deepEqual(first.usage, {
      tiles: { used: 0, limit: 10000 },
      metadata: { used: 0, limit: 500 },
      search: { used: 0, limit: 100 },
    });
    assert.deepEqual(first.usage, second.usage);
    assert.equal(second.minute_used, first.minute_used);
    const reserved = await budget('reserve', 'tiles');
    assert.equal(reserved.allowed, true);
    assert.equal(reserved.day_used, 2001);
    assert.equal(reserved.usage.tiles.used, 1);
  }));
test('exhausted imagery allowance does not exhaust place search or metadata', () =>
  transaction(async () => {
    await db.exec(
      'update private.map_preview_budget set tiles_used=10000,day_used=unclassified_used+10000',
    );
    await identify();
    const tiles = await budget('reserve', 'tiles');
    assert.equal(tiles.allowed, false);
    assert.equal(tiles.blocked_by, 'tiles');
    const search = await budget('reserve', 'search');
    assert.equal(search.allowed, true);
    assert.equal(search.usage.search.used, 1);
    const metadata = await budget('reserve', 'metadata');
    assert.equal(metadata.allowed, true);
    assert.equal(metadata.usage.metadata.used, 1);
    assert.equal(metadata.day_used, 12002);
  }));
test('each category stops at its own last slot without consuming denied requests', () =>
  transaction(async () => {
    await db.exec(`update private.map_preview_budget set tiles_used=9999,metadata_used=499,search_used=99,
    day_used=unclassified_used+9999+499+99`);
    await identify();
    for (const kind of ['tiles', 'metadata', 'search'] as const) {
      assert.equal((await budget('reserve', kind)).allowed, true);
      const denied = await budget('reserve', kind);
      assert.equal(denied.allowed, false);
      assert.equal(denied.blocked_by, kind);
      assert.equal(denied.usage[kind].used, denied.usage[kind].limit);
    }
    assert.equal((await budget()).minute_used, 3);
  }));
test('shared pause and minute limit remain enforced; UTC rollover resets all categories', () =>
  transaction(async () => {
    await identify();
    await budget('disable');
    assert.equal((await budget('reserve', 'search')).blocked_by, 'paused');
    await budget('enable');
    await db.exec('reset role');
    await db.exec(
      "update private.map_preview_budget set minute_used=minute_limit,usage_minute=date_trunc('minute',clock_timestamp())",
    );
    await identify();
    assert.equal((await budget('reserve', 'metadata')).blocked_by, 'minute');
    await db.exec('reset role');
    await db.exec(`update private.map_preview_budget set usage_day=(clock_timestamp() at time zone 'UTC')::date-1,
    usage_minute=date_trunc('minute',clock_timestamp())-interval '1 minute'`);
    await identify();
    const reset = await budget('reserve', 'search');
    assert.equal(reset.allowed, true);
    assert.equal(reset.day_used, 1);
    assert.equal(reset.unclassified_used, 0);
    assert.equal(reset.usage.search.used, 1);
    assert.equal(reset.usage.tiles.used, 0);
    assert.equal(reset.minute_used, 1);
  }));
test('anonymous and non-admin callers cannot read or reserve allowances', async () => {
  for (const id of [null, other])
    await transaction(async () => {
      await identify(id);
      await assert.rejects(budget(), /permission denied|Platform admin/);
    });
  await transaction(async () => {
    await identify();
    await assert.rejects(
      db.exec('update private.map_preview_budget set tiles_limit=100000'),
      /permission denied/,
    );
  });
  for (const id of [null, admin])
    await transaction(async () => {
      await identify(id);
      await assert.rejects(
        db.query("select private.apply_map_request_budget('enable', null)"),
        /permission denied/,
      );
    });
});
test('uncategorised or invalid reservations fail closed', async () => {
  for (const kind of [null, 'anything'])
    await transaction(async () => {
      await identify();
      await assert.rejects(budget('reserve', kind), /Invalid map budget/);
    });
});
