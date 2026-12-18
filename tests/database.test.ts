import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { buyerShareUrl } from '../src/features/publishing/buyer-share-url';
import type { BuyerAnalyticsSummary } from '../src/features/viewer/buyer-analytics';
import type { MapHealthReport } from '../src/features/maps/map-health-model';
import { enquiryIssue, type OperationsReport } from '../src/features/operations/model';
import type { BuyerCheck } from '../src/features/operations/buyer-check';
import type { InfrastructureHealth } from '../src/features/operations/usage-model';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Executes the actual migration and PostgreSQL RLS engine. Only Supabase Auth's
// users table/uid() adapter are simulated; app tables, functions and policies are real SQL.
const db = new PGlite();
const ids = {
  admin: '00000000-0000-4000-8000-000000000001',
  ownerA: '00000000-0000-4000-8000-000000000002',
  salesA: '00000000-0000-4000-8000-000000000003',
  ownerB: '00000000-0000-4000-8000-000000000004',
  outsider: '00000000-0000-4000-8000-000000000005',
  unverified: '00000000-0000-4000-8000-000000000006',
  orgA: '10000000-0000-4000-8000-000000000001',
  orgB: '10000000-0000-4000-8000-000000000002',
  projectA: '20000000-0000-4000-8000-000000000001',
  projectB: '20000000-0000-4000-8000-000000000002',
};

async function identify(userId: string | null) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? '']);
  await db.exec(`set local role ${userId ? 'authenticated' : 'anon'}`);
}

async function asUser(userId: string | null, run: () => Promise<void>) {
  await db.exec('begin');
  try {
    await identify(userId);
    await run();
  } finally {
    await db.exec('rollback');
  }
}

before(async () => {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  await db.exec(`
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,metadata jsonb,unique(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated,anon;
    grant select,insert,update,delete on storage.objects to authenticated;
  `);
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611110001_foundation.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611110002_project_details.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611110003_files_and_content.sql', import.meta.url),
      'utf8',
    ),
  );
  // PGlite does not ship PostGIS. Only spatial validation is replaced here;
  // migration 004 and its real RLS/RPC workflow run unchanged. See hosted-layout-checks.sql.
  await db.exec(`create function private.validate_layout(payload jsonb) returns jsonb language sql as $$
    select coalesce(payload->'_test_report', '{"errors":[],"warnings":[]}'::jsonb)
  $$`);
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611110004_layout_revisions.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611140006_map_preview_budget.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611140007_map_budget_lock_clock.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611140008_alignment_drafts.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611140009_visual_placement.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL(
        '../supabase/migrations/202611140010_configurable_map_allowance.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611140012_plot_availability.sql', import.meta.url),
      'utf8',
    ),
  );

  await db.exec(
    await readFile(
      new URL('../supabase/migrations/202611140013_plot_pricing.sql', import.meta.url),
      'utf8',
    ),
  );
  for (const file of [
    '202611140014_viewer_inventory.sql',
    '202611140015_enquiries.sql',
    '202611140016_publishing.sql',
    '202611140017_public_enquiries.sql',
    '202611150019_inventory_batches.sql',
    '202611210020_plot_dimensions.sql',
    '202611210021_publish_plot_dimensions.sql',
    '202611290022_product_analytics.sql',
    '202611290023_project_buyer_analytics.sql',
    '202612060024_crystal_city_phase_two_placement.sql',
    '202612100027_map_health.sql',
    '202612100028_operations.sql',
    '202612100029_buyer_checks.sql',
    '202612100030_infrastructure_health.sql',
    '202612100031_qr_monitor_cadence.sql',
    '202612100032_prevent_duplicate_workspaces.sql',
    '202612110033_inventory_polling_and_notification_counts.sql',
    '202612110038_whatsapp_analytics.sql',
    '202612150044_buyer_map_visibility.sql',
    '202612160045_buyer_map_intro_animation.sql',
    '202612180045_poll_version_format.sql',
  ]) {
    await db.exec(
      await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), 'utf8'),
    );
  }
  for (const [name, id] of Object.entries(ids).filter(
    ([name]) => !name.startsWith('org') && !name.startsWith('project'),
  )) {
    await db.query('insert into auth.users values ($1, $2, $3, $4)', [
      id,
      `${name.toLowerCase()}@example.test`,
      name === 'unverified' ? null : new Date().toISOString(),
      { role: 'admin', is_platform_admin: true },
    ]);
  }
  await db.query('insert into public.platform_admins(user_id, created_by) values ($1, $1)', [
    ids.admin,
  ]);
  await db.query(
    "insert into public.organisations(id, name, created_by) values ($1, 'Developer A', $3), ($2, 'Developer B', $3)",
    [ids.orgA, ids.orgB, ids.admin],
  );
  await db.query(
    "insert into public.memberships(organisation_id,user_id,role) values ($1,$2,'owner'),($1,$3,'sales'),($4,$5,'owner')",
    [ids.orgA, ids.ownerA, ids.salesA, ids.orgB, ids.ownerB],
  );
  await db.query(
    "insert into public.projects(id,organisation_id,name,created_by) values ($1,$2,'Project A',$3),($4,$5,'Project B',$6)",
    [ids.projectA, ids.orgA, ids.ownerA, ids.projectB, ids.orgB, ids.ownerB],
  );
});
after(async () => {
  await db.close();
});

test('only platform admins can update the active Crystal City Phase 2 placement', () =>
  asUser(ids.admin, async () => {
    const project = '8b331a75-e4ec-4758-bd6e-1425d68d8341';
    const revision = 'e9fcb6a5-c761-448c-ba52-117679edb5ba';
    const [publicId, source, edition] = Array.from({ length: 3 }, () => crypto.randomUUID());
    const transform = { longitude: 73.95094, latitude: 18.45256, rotation: -0.8, span_metres: 127 };
    await db.exec('reset role');
    await db.query(
      "insert into public.projects(id, organisation_id, name, created_by, public_id) values ($1,$2,'Crystal City',$3,$4)",
      [project, ids.orgA, ids.admin, publicId],
    );
    await db.query(
      "insert into public.project_files(id, organisation_id, project_id, kind, original_name, mime_type, size_bytes, uploaded_by) values ($1,$2,$3,'source','plan.pdf','application/pdf',1,$4)",
      [source, ids.orgA, project, ids.admin],
    );
    await db.query(
      "insert into public.layout_revisions(id, organisation_id, project_id, source_file_id, revision_number, import_key, local_features, validation_report, status, prepared_by) values ($1,$2,$3,$4,1,gen_random_uuid(),'{}','{}','reviewed',$5)",
      [revision, ids.orgA, project, source, ids.admin],
    );
    await db.query(
      'insert into public.project_publications(id, organisation_id, project_id, revision_id, request_key, created_by, snapshot) values ($1,$2,$3,$4,gen_random_uuid(),$5,$6)',
      [edition, ids.orgA, project, revision, ids.admin, JSON.stringify({ placement: transform })],
    );
    await db.query(
      'insert into public.project_publication_state(project_id, organisation_id, publication_id) values ($1,$2,$3)',
      [project, ids.orgA, edition],
    );
    const save = (version: number, value = transform) =>
      db.query('select public.save_phase_two_placement($1,$2,$3,$4) as placement', [
        publicId,
        edition,
        version,
        JSON.stringify(value),
      ]);
    for (const user of [null, ids.ownerA, ids.salesA]) {
      await identify(user);
      await denied(() => save(0), /permission denied|Only platform admins/);
    }
    await identify(ids.admin);
    await denied(() => save(0, { ...transform, span_metres: 999 }), /outside/i);
    assert.deepEqual((await save(0)).rows[0], { placement: { transform, version: 1 } });
    await denied(() => save(0), /Placement changed/);
    const updated = { ...transform, rotation: 0.3 };
    assert.deepEqual((await save(1, updated)).rows[0], {
      placement: { transform: updated, version: 2 },
    });
    await identify(null);
    const read = (id: string) =>
      db.query('select public.published_phase_two_placement($1,$2) as placement', [publicId, id]);
    assert.deepEqual((await read(edition)).rows[0], {
      placement: { transform: updated, version: 2 },
    });
    assert.deepEqual((await read(crypto.randomUUID())).rows[0], { placement: null });
  }));

test('map preview allowance is platform-only and direct counter writes are denied', async () => {
  for (const account of [null, ids.ownerA, ids.salesA, ids.ownerB, ids.outsider]) {
    await asUser(account, async () => {
      await assert.rejects(
        db.query("select public.map_preview_budget('reserve')"),
        /permission denied|Platform admin/,
      );
    });
  }
  await asUser(ids.admin, async () => {
    await assert.rejects(
      db.exec('update private.map_preview_budget set day_used=0'),
      /permission denied/,
    );
  });
});

test('persistent map allowance enforces pause, minute/day limits and UTC reset', async () => {
  await asUser(ids.admin, async () => {
    const budget = async (operation: string) =>
      (
        await db.query<{
          value: { enabled: boolean; allowed: boolean; day_used: number; minute_used: number };
        }>('select public.map_preview_budget($1) as value', [operation])
      ).rows[0].value;
    assert.equal((await budget('reserve')).allowed, false);
    assert.equal((await budget('enable')).enabled, true);
    assert.equal((await budget('reserve')).day_used, 1);
    await db.exec('reset role');
    await db.exec(
      "update private.map_preview_budget set day_used=999,minute_used=0,usage_minute=date_trunc('minute',clock_timestamp())",
    );
    await identify(ids.admin);
    assert.equal((await budget('reserve')).allowed, true);
    assert.equal((await budget('reserve')).allowed, false);
    await db.exec('reset role');
    await db.exec(
      "update private.map_preview_budget set usage_day=(now() at time zone 'UTC')::date-1,usage_minute=date_trunc('minute',clock_timestamp())-interval '1 minute',minute_used=120",
    );
    await identify(ids.admin);
    assert.equal((await budget('reserve')).day_used, 1);
    await db.exec('reset role');
    await db.exec(
      "update private.map_preview_budget set minute_used=120,usage_minute=date_trunc('minute',clock_timestamp())",
    );
    await identify(ids.admin);
    assert.equal((await budget('reserve')).allowed, false);
    assert.equal((await budget('disable')).enabled, false);
    assert.equal((await budget('reserve')).allowed, false);
  });
});

test('anonymous requests cannot read private projects', async () => {
  await asUser(null, async () => {
    await assert.rejects(db.query('select * from public.projects'), /permission denied/);
  });
});

test('owners and sales only see their own organisation, including direct project ID queries', async () => {
  for (const user of [ids.ownerA, ids.salesA])
    await asUser(user, async () => {
      assert.deepEqual(
        (await db.query<{ name: string }>('select name from public.projects')).rows,
        [{ name: 'Project A' }],
      );
      assert.equal(
        (await db.query('select * from public.projects where id=$1', [ids.projectB])).rows.length,
        0,
      );
      assert.equal(
        (await db.query('select * from public.organisations where id=$1', [ids.orgB])).rows.length,
        0,
      );
    });
});

test('admin sees both organisations; forged user metadata grants no access', async () => {
  await asUser(ids.admin, async () => {
    assert.equal((await db.query('select * from public.projects')).rows.length, 2);
  });
  await asUser(ids.outsider, async () => {
    assert.equal((await db.query('select * from public.projects')).rows.length, 0);
    assert.equal((await db.query('select * from public.platform_admins')).rows.length, 0);
  });
});

test('owner can rename own project but not a different organisation project', async () => {
  await asUser(ids.ownerA, async () => {
    assert.equal(
      (
        await db.query("update public.projects set name='Updated A' where id=$1 returning id", [
          ids.projectA,
        ])
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query("update public.projects set name='Intrusion' where id=$1 returning id", [
          ids.projectB,
        ])
      ).rows.length,
      0,
    );
  });
});

test('sales cannot rename or create projects', async () => {
  await asUser(ids.salesA, async () => {
    assert.equal(
      (
        await db.query("update public.projects set name='Intrusion' where id=$1 returning id", [
          ids.projectA,
        ])
      ).rows.length,
      0,
    );
    await assert.rejects(
      db.query("insert into public.projects(organisation_id,name) values($1,'Intrusion')", [
        ids.orgA,
      ]),
      /row-level security/,
    );
  });
});

test('owners cannot transfer projects, edit public IDs or bypass publication', async () => {
  for (const mutation of [
    'update public.projects set organisation_id=organisation_id',
    'update public.projects set public_id=gen_random_uuid()',
    "update public.projects set status='published'",
  ])
    await asUser(ids.ownerA, async () => {
      await assert.rejects(db.query(mutation), /permission denied/);
    });
});

test('no application account can directly grant itself admin or membership permissions', async () => {
  for (const user of [ids.ownerA, ids.salesA, ids.admin, ids.outsider]) {
    await asUser(user, async () => {
      await assert.rejects(
        db.query('insert into public.platform_admins(user_id) values($1)', [user]),
        /permission denied/,
      );
    });
    await asUser(user, async () => {
      await assert.rejects(
        db.query("insert into public.memberships values($1,$2,'owner',now())", [ids.orgB, user]),
        /permission denied/,
      );
    });
  }
});

test('organisation creation requires database-verified platform admin privilege', async () => {
  await asUser(ids.ownerA, async () => {
    await assert.rejects(
      db.query("select public.create_organisation('Forged workspace')"),
      /Platform admin/,
    );
  });
  await asUser(ids.admin, async () => {
    await db.query("select public.create_organisation('New developer')");
    assert.equal((await db.query('select * from public.organisations')).rows.length, 3);
    await assert.rejects(db.query("select public.create_organisation('  NEW developer  ')"), {
      code: '23505',
    });
  });
});

test('invitation role and organisation boundaries hold even for direct RPC calls', async () => {
  await asUser(ids.salesA, async () => {
    await assert.rejects(
      db.query("select public.reserve_invitation($1,'outsider@example.test','sales')", [ids.orgA]),
      /owner access/,
    );
  });
  await asUser(ids.ownerA, async () => {
    await assert.rejects(
      db.query("select public.reserve_invitation($1,'outsider@example.test','sales')", [ids.orgB]),
      /owner access/,
    );
  });
  await asUser(ids.ownerA, async () => {
    await assert.rejects(
      db.query("select public.reserve_invitation($1,'outsider@example.test','owner')", [ids.orgA]),
      /Only platform admins/,
    );
  });
});

test('only the matching verified email can accept an invitation, and acceptance is idempotent', async () => {
  await asUser(ids.ownerA, async () => {
    await db.query("select public.reserve_invitation($1,'outsider@example.test','sales')", [
      ids.orgA,
    ]);
    await identify(ids.ownerB);
    assert.equal(
      (await db.query<{ accepted: number }>('select public.accept_my_invitations() as accepted'))
        .rows[0].accepted,
      0,
    );
    await identify(ids.outsider);
    assert.equal(
      (await db.query<{ accepted: number }>('select public.accept_my_invitations() as accepted'))
        .rows[0].accepted,
      1,
    );
    assert.equal(
      (await db.query<{ accepted: number }>('select public.accept_my_invitations() as accepted'))
        .rows[0].accepted,
      0,
    );
    assert.deepEqual(
      (await db.query<{ role: string }>('select role from public.memberships')).rows,
      [{ role: 'sales' }],
    );
    assert.equal((await db.query('select * from public.projects')).rows.length, 1);
  });
});

test('unverified, revoked and expired invitations do not grant membership', async () => {
  await asUser(ids.ownerA, async () => {
    await db.query("select public.reserve_invitation($1,'unverified@example.test','sales')", [
      ids.orgA,
    ]);
    await identify(ids.unverified);
    assert.equal(
      (await db.query<{ accepted: number }>('select public.accept_my_invitations() as accepted'))
        .rows[0].accepted,
      0,
    );
  });
  await asUser(ids.ownerA, async () => {
    await db.query(
      "select public.revoke_invitation(public.reserve_invitation($1,'outsider@example.test','sales'))",
      [ids.orgA],
    );
    await identify(ids.outsider);
    assert.equal(
      (await db.query<{ accepted: number }>('select public.accept_my_invitations() as accepted'))
        .rows[0].accepted,
      0,
    );
  });
  await asUser(ids.ownerA, async () => {
    await db.query("select public.reserve_invitation($1,'outsider@example.test','sales')", [
      ids.orgA,
    ]);
    await db.exec("reset role; update public.invitations set expires_at=now()-interval '1 day'");
    await identify(ids.outsider);
    assert.equal(
      (await db.query<{ accepted: number }>('select public.accept_my_invitations() as accepted'))
        .rows[0].accepted,
      0,
    );
  });
});

test('owners cannot overwrite or revoke owner invitations; accepting another invite never downgrades existing members', async () => {
  await asUser(ids.admin, async () => {
    const { rows } = await db.query<{ id: string }>(
      "select public.reserve_invitation($1,'outsider@example.test','owner') as id",
      [ids.orgA],
    );
    await identify(ids.ownerA);
    await assert.rejects(
      db.query('select public.revoke_invitation($1)', [rows[0].id]),
      /access denied/,
    );
  });
  await asUser(ids.admin, async () => {
    await db.query("select public.reserve_invitation($1,'outsider@example.test','owner')", [
      ids.orgA,
    ]);
    await identify(ids.ownerA);
    await assert.rejects(
      db.query("select public.reserve_invitation($1,'outsider@example.test','sales')", [ids.orgA]),
      /Only platform admins/,
    );
  });
  await asUser(ids.admin, async () => {
    await db.query("select public.reserve_invitation($1,'ownera@example.test','sales')", [
      ids.orgA,
    ]);
    await identify(ids.ownerA);
    await db.query('select public.accept_my_invitations()');
    assert.equal(
      (
        await db.query<{ role: string }>('select role from public.memberships where user_id=$1', [
          ids.ownerA,
        ])
      ).rows[0].role,
      'owner',
    );
  });
});

test('project content edits are owner-scoped and preserve immutable IDs', async () => {
  await asUser(ids.ownerA, async () => {
    await db.query(
      "update public.projects set description='Approved draft', area_unit='sq_yd', show_prices=true where id=$1",
      [ids.projectA],
    );
    assert.equal(
      (
        await db.query<{ description: string }>(
          'select description from public.projects where id=$1',
          [ids.projectA],
        )
      ).rows[0].description,
      'Approved draft',
    );
    assert.equal(
      (
        await db.query('update public.projects set description=$1 where id=$2 returning id', [
          'Intrusion',
          ids.projectB,
        ])
      ).rows.length,
      0,
    );
  });
  await asUser(ids.salesA, async () => {
    assert.equal(
      (
        await db.query('update public.projects set description=$1 where id=$2 returning id', [
          'Sales edit',
          ids.projectA,
        ])
      ).rows.length,
      0,
    );
  });
});

test('direct database requests reject invalid display settings and partial coordinates', async () => {
  for (const update of [
    "area_unit='acre'",
    "accent_color='javascript:alert(1)'",
    'entrance_latitude=91',
    'entrance_latitude=18',
    "description=repeat('a',4001)",
  ]) {
    await asUser(ids.ownerA, async () => {
      await assert.rejects(
        db.query(`update public.projects set ${update} where id=$1`, [ids.projectA]),
        /check constraint/,
      );
    });
  }
});

test('stale project edits affect no rows and updates record the actor', async () => {
  await asUser(ids.ownerA, async () => {
    const original = (
      await db.query<{ updated_at: string }>('select updated_at from public.projects where id=$1', [
        ids.projectA,
      ])
    ).rows[0];
    await db.query("update public.projects set name='Latest version' where id=$1", [ids.projectA]);
    const stale = await db.query(
      "update public.projects set name='Stale edit' where id=$1 and updated_at=$2 returning id",
      [ids.projectA, original.updated_at],
    );
    assert.equal(stale.rows.length, 0);
    await db.exec('reset role');
    const audit = await db.query<{ actor_id: string }>(
      "select actor_id from private.access_events where target_id=$1 and action='project_updated'",
      [ids.projectA],
    );
    assert.equal(audit.rows[0].actor_id, ids.ownerA);
  });
});

const fileId = '30000000-0000-4000-8000-000000000001';
const objectPath = `${ids.orgA}/${ids.projectA}/${fileId}`;
async function reserveTestFile(kind = 'source') {
  await db.query(
    "insert into public.project_files(id,organisation_id,project_id,kind,original_name,mime_type,size_bytes) values ($1,$2,$3,$4,'plan.pdf','application/pdf',42)",
    [fileId, ids.orgA, ids.projectA, kind],
  );
}
async function uploadTestObject() {
  await db.query(
    "insert into storage.objects(bucket_id,name,metadata) values ('project-files',$1,$2)",
    [objectPath, { size: 42, mimetype: 'application/pdf' }],
  );
}
test('private file bucket and scoped reservation prevent arbitrary storage writes', async () => {
  assert.equal(
    (
      await db.query<{ public: boolean }>(
        "select public from storage.buckets where id='project-files'",
      )
    ).rows[0].public,
    false,
  );
  await asUser(ids.ownerA, async () => {
    await assert.rejects(uploadTestObject(), /row-level security/);
  });
  await asUser(ids.ownerA, async () => {
    await reserveTestFile();
    await uploadTestObject();
    await assert.rejects(
      db.query("insert into storage.objects(bucket_id,name) values ('project-files',$1)", [
        `${ids.orgB}/${ids.projectB}/${fileId}`,
      ]),
      /row-level security/,
    );
  });
});
test('file completion requires matching stored bytes and source plans exclude sales', async () => {
  await asUser(ids.ownerA, async () => {
    await reserveTestFile();
    await assert.rejects(
      db.query('select public.complete_project_file($1)', [fileId]),
      /incomplete/,
    );
  });
  await asUser(ids.ownerA, async () => {
    await reserveTestFile();
    await uploadTestObject();
    await db.query('select public.complete_project_file($1)', [fileId]);
    await identify(ids.salesA);
    assert.equal((await db.query('select * from public.project_files')).rows.length, 0);
    assert.equal((await db.query('select * from storage.objects')).rows.length, 0);
    await identify(ids.ownerB);
    assert.equal((await db.query('select * from storage.objects')).rows.length, 0);
  });
});
test('document access remains tenant-scoped and archived files lose storage access', async () => {
  await asUser(ids.ownerA, async () => {
    await reserveTestFile('document');
    await uploadTestObject();
    await db.query('select public.complete_project_file($1)', [fileId]);
    await identify(ids.salesA);
    assert.equal((await db.query('select * from storage.objects')).rows.length, 1);
    assert.equal(
      (await db.query("update public.project_files set caption='Sales edit' returning id")).rows
        .length,
      0,
    );
    await identify(ids.ownerA);
    await db.query('select public.archive_project_file($1,true)', [fileId]);
    assert.equal((await db.query('select * from storage.objects')).rows.length, 0);
    await db.query('select public.archive_project_file($1,false)', [fileId]);
    assert.equal((await db.query('select * from storage.objects')).rows.length, 1);
    assert.equal(
      (await db.query("update storage.objects set metadata='{}' returning id")).rows.length,
      0,
    );
  });
});
test('file identity, project linkage and source visibility cannot be forged', async () => {
  await asUser(ids.ownerA, async () => {
    await assert.rejects(
      db.query(
        "insert into public.project_files(id,organisation_id,project_id,kind,original_name,mime_type,size_bytes) values ($1,$2,$3,'source','plan.pdf','application/pdf',42)",
        [fileId, ids.orgA, ids.projectB],
      ),
      /foreign key/,
    );
  });
  await asUser(ids.salesA, async () => {
    await assert.rejects(reserveTestFile(), /row-level security/);
  });
  await asUser(ids.ownerA, async () => {
    await reserveTestFile();
    await assert.rejects(
      db.query('update public.project_files set publish_requested=true where id=$1', [fileId]),
      /check constraint/,
    );
  });
  await asUser(ids.ownerA, async () => {
    await reserveTestFile();
    await assert.rejects(
      db.query('update public.project_files set project_id=$1', [ids.projectB]),
      /permission denied/,
    );
  });
});
test('amenities and nearby records keep status, distance and ownership boundaries', async () => {
  await asUser(ids.ownerA, async () => {
    await db.query(
      "insert into public.amenities(organisation_id,project_id,name,status) values ($1,$2,'Park','proposed')",
      [ids.orgA, ids.projectA],
    );
    await db.query(
      "insert into public.nearby_places(organisation_id,project_id,name,category,distance_value,distance_unit,distance_basis) values ($1,$2,'School','education',2,'km','developer_estimate')",
      [ids.orgA, ids.projectA],
    );
    await identify(ids.salesA);
    assert.equal((await db.query('select * from public.amenities')).rows.length, 1);
    assert.equal(
      (await db.query("update public.amenities set status='existing' returning id")).rows.length,
      0,
    );
    await identify(ids.ownerB);
    assert.equal((await db.query('select * from public.nearby_places')).rows.length, 0);
  });
  await asUser(ids.ownerA, async () => {
    await assert.rejects(
      db.query(
        "insert into public.amenities(organisation_id,project_id,name,status) values ($1,$2,'Park','complete')",
        [ids.orgA, ids.projectA],
      ),
      /check constraint/,
    );
  });
  await asUser(ids.ownerA, async () => {
    await assert.rejects(
      db.query(
        "insert into public.nearby_places(organisation_id,project_id,name,category,distance_value) values ($1,$2,'School','education',2)",
        [ids.orgA, ids.projectA],
      ),
      /check constraint/,
    );
  });
  await asUser(null, async () => {
    await assert.rejects(db.query('select * from public.project_files'), /permission denied/);
  });
});

const layoutKey = '40000000-0000-4000-8000-000000000001';
const revisionKey = '40000000-0000-4000-8000-000000000002';
const layoutPayload = {
  plots: [
    {
      key: 'plot-one',
      label: '1',
      kind: 'plot',
      aliases: [],
      source_area: 900,
      area_unit: 'sq_ft',
      note: '',
      ring: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ],
    },
  ],
};
async function preparedSource() {
  await identify(ids.ownerA);
  await reserveTestFile();
  await uploadTestObject();
  await db.query('select public.complete_project_file($1)', [fileId]);
}
async function importTestLayout(key = layoutKey, payload: unknown = layoutPayload) {
  return (
    await db.query<{ id: string }>('select public.import_layout($1,$2,$3,$4) as id', [
      ids.projectA,
      fileId,
      payload,
      key,
    ])
  ).rows[0].id;
}
test('only platform operators import layouts; no direct table mutation grants exist', async () => {
  await asUser(ids.ownerA, async () => {
    await preparedSource();
    await assert.rejects(importTestLayout(), /operator access/);
  });
  await asUser(ids.admin, async () => {
    await assert.rejects(
      db.query(
        'insert into public.plots(organisation_id,project_id,external_key)values($1,$2,$3)',
        [ids.orgA, ids.projectA, 'forged'],
      ),
      /permission denied/,
    );
  });
});
test('imports are atomic, retry-idempotent, and retain stable IDs through label changes', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const first = await importTestLayout();
    assert.equal(await importTestLayout(), first);
    const before = (
      await db.query<{ plot_id: string }>(
        'select plot_id from public.plot_geometries where layout_revision_id=$1',
        [first],
      )
    ).rows[0].plot_id;
    const second = await importTestLayout(revisionKey, {
      plots: [{ ...layoutPayload.plots[0], label: 'Renamed' }],
    });
    const after = (
      await db.query<{ plot_id: string }>(
        'select plot_id from public.plot_geometries where layout_revision_id=$1',
        [second],
      )
    ).rows[0].plot_id;
    assert.equal(before, after);
    assert.equal((await db.query('select * from public.layout_revisions')).rows.length, 2);
    assert.equal(
      (
        await db.query<{ label: string }>(
          'select label from public.plot_geometries where layout_revision_id=$1',
          [first],
        )
      ).rows[0].label,
      '1',
    );
  });
});
test('retry keys cannot change payloads and failed imports leave no partial revisions', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    await importTestLayout();
    await db.exec('savepoint invalid_import');
    await assert.rejects(importTestLayout(layoutKey, { plots: [] }), /already used/);
    await db.exec('rollback to invalid_import');
    assert.equal((await db.query('select * from public.layout_revisions')).rows.length, 1);
  });
});
test('local review is tenant-scoped, excludes sales mutations and never verifies geography', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const id = await importTestLayout();
    await identify(ids.salesA);
    assert.equal((await db.query('select * from public.layout_revisions')).rows.length, 0);
    await db.exec('savepoint denied');
    await assert.rejects(
      db.query('select public.review_layout($1,true,$2)', [id, 'checked']),
      /manager access/,
    );
    await db.exec('rollback to denied');
    await identify(ids.ownerB);
    await db.exec('savepoint denied');
    await assert.rejects(
      db.query('select public.review_layout($1,true,$2)', [id, 'checked']),
      /manager access/,
    );
    await db.exec('rollback to denied');
    await identify(ids.ownerA);
    await db.query('select public.review_layout($1,true,$2)', [id, 'Plan checked']);
    await identify(ids.salesA);
    assert.equal((await db.query('select * from public.plot_geometries')).rows.length, 1);
    assert.equal(
      (
        await db.query<{ alignment_status: string }>(
          'select alignment_status from public.layout_revisions',
        )
      ).rows[0].alignment_status,
      'pending',
    );
  });
});
test('geometry errors block approval and reviewed history cannot be rewritten', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const id = await importTestLayout(layoutKey, {
      ...layoutPayload,
      _test_report: { errors: ['Self intersection'], warnings: [] },
    });
    await identify(ids.ownerA);
    await assert.rejects(
      db.query('select public.review_layout($1,true,$2)', [id, 'checked']),
      /Resolve layout errors/,
    );
  });
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const id = await importTestLayout();
    await identify(ids.ownerA);
    await db.query('select public.review_layout($1,false,$2)', [id, 'Correct the boundary']);
    await assert.rejects(
      db.query('select public.review_layout($1,true,$2)', [id, 'checked']),
      /already reviewed/,
    );
  });
});

const alignmentEvidence = {
  format: 'apexplot-alignment-v1',
  source: 'survey',
  source_note: 'Synthetic survey fixture only',
  accuracy_metres: 1,
  phase_note: 'Test-only complete parcel boundary',
  independent_coordinates: true,
  points: [0, 1, 2, 3].map((vertex) => ({
    reference: { collection: 'plots', key: 'plot-one', vertex },
    latitude: 18 + vertex * 0.0001,
    longitude: 74 + vertex * 0.0001,
  })),
};
async function saveTestAlignment(
  revision: string,
  key = layoutKey,
  payload: unknown = alignmentEvidence,
  expected: string | null = null,
) {
  return (
    await db.query<{ id: string }>('select public.save_alignment_draft($1,$2,$3,$4) as id', [
      revision,
      payload,
      key,
      expected,
    ])
  ).rows[0].id;
}
test('alignment evidence is immutable, scoped, retry-idempotent and detects stale edits', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const revision = await importTestLayout();
    const first = await saveTestAlignment(revision);
    assert.equal(await saveTestAlignment(revision), first);
    const changed = { ...alignmentEvidence, phase_note: 'Updated test-only phase description' };
    await db.exec('savepoint stale');
    await assert.rejects(saveTestAlignment(revision, revisionKey, changed), /Alignment changed/);
    await db.exec('rollback to stale');
    const second = await saveTestAlignment(revision, revisionKey, changed, first);
    assert.notEqual(first, second);
    assert.equal(
      (
        await db.query<{ count: number }>(
          'select count(*)::int as count from public.layout_alignment_drafts',
        )
      ).rows[0].count,
      2,
    );
    assert.equal(
      (
        await db.query<{ alignment_status: string }>(
          'select alignment_status from public.layout_revisions where id=$1',
          [revision],
        )
      ).rows[0].alignment_status,
      'pending',
    );
    for (const [user, count] of [
      [ids.ownerA, 2],
      [ids.ownerB, 0],
      [ids.salesA, 0],
      [ids.outsider, 0],
    ] as const) {
      await identify(user);
      assert.equal(
        (await db.query('select * from public.layout_alignment_drafts')).rows.length,
        count,
      );
    }
    await identify(ids.ownerA);
    await assert.rejects(saveTestAlignment(revision), /Platform operator/);
  });
  await asUser(ids.admin, async () => {
    await assert.rejects(
      db.exec('update public.layout_alignment_drafts set version=42'),
      /permission denied/,
    );
  });
  await asUser(null, async () => {
    await assert.rejects(
      db.query('select public.save_alignment_draft($1,$2,$3,null)', [
        layoutKey,
        alignmentEvidence,
        revisionKey,
      ]),
      /permission denied/,
    );
  });
});
test('alignment drafts reject missing evidence, foreign corners and conflicting retry keys atomically', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const revision = await importTestLayout();
    for (const payload of [
      { ...alignmentEvidence, source: 'satellite' },
      { ...alignmentEvidence, independent_coordinates: false },
      { ...alignmentEvidence, accuracy_metres: null },
      { ...alignmentEvidence, points: alignmentEvidence.points.slice(0, 3) },
      {
        ...alignmentEvidence,
        points: alignmentEvidence.points.map((p) => ({ ...p, latitude: null })),
      },
      {
        ...alignmentEvidence,
        points: alignmentEvidence.points.map((p) => ({
          ...p,
          reference: { ...p.reference, key: 'foreign-corner' },
        })),
      },
      {
        ...alignmentEvidence,
        points: alignmentEvidence.points.map((p) => ({
          ...p,
          reference: { ...p.reference, vertex: 4 },
        })),
      },
    ]) {
      await db.exec('savepoint bad');
      await assert.rejects(saveTestAlignment(revision, layoutKey, payload));
      await db.exec('rollback to bad');
    }
    assert.equal((await db.query('select * from public.layout_alignment_drafts')).rows.length, 0);
    await saveTestAlignment(revision);
    await assert.rejects(
      saveTestAlignment(revision, layoutKey, {
        ...alignmentEvidence,
        phase_note: 'Changed evidence same key',
      }),
      /already used/,
    );
  });
});

const visualEvidence = {
  format: 'apexplot-visual-placement-v1',
  source: 'operator_visual',
  approximate: true,
  confirmed: true,
  phase_note: 'Synthetic visual phase and entrance',
  transform: { latitude: 18, longitude: 74, rotation: 45, span_metres: 200 },
};
async function saveVisual(
  revision: string,
  payload: unknown = visualEvidence,
  key = revisionKey,
  expected: string | null = null,
) {
  return (
    await db.query<{ id: string }>('select public.save_visual_placement($1,$2,$3,$4) as id', [
      revision,
      payload,
      key,
      expected,
    ])
  ).rows[0].id;
}
test('visual drafts share locked alignment history, preserve approval and enforce tenant read/operator write access', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const revision = await importTestLayout();
    const coordinate = await saveTestAlignment(revision);
    await db.exec('savepoint stale_visual');
    await assert.rejects(saveVisual(revision), /Alignment changed/);
    await db.exec('rollback to stale_visual');
    const visual = await saveVisual(revision, visualEvidence, revisionKey, coordinate);
    assert.equal(await saveVisual(revision, visualEvidence, revisionKey, coordinate), visual);
    assert.equal(
      (
        await db.query<{ alignment_status: string }>(
          'select alignment_status from public.layout_revisions',
        )
      ).rows[0].alignment_status,
      'pending',
    );
    assert.equal((await db.query('select * from public.plot_geometries')).rows.length, 1);
    for (const [user, count] of [
      [ids.ownerA, 2],
      [ids.ownerB, 0],
      [ids.salesA, 0],
      [ids.outsider, 0],
    ] as const) {
      await identify(user);
      assert.equal(
        (await db.query('select * from public.layout_alignment_drafts')).rows.length,
        count,
      );
    }
    await identify(ids.ownerA);
    await assert.rejects(saveVisual(revision), /Platform operator/);
  });
  await asUser(null, async () => {
    await assert.rejects(saveVisual(layoutKey), /permission denied/);
  });
});
test('visual draft SQL rejects malformed or misleading evidence and conflicting retries', async () => {
  await asUser(ids.admin, async () => {
    await preparedSource();
    await identify(ids.admin);
    const revision = await importTestLayout();
    for (const payload of [
      null,
      {},
      { ...visualEvidence, confirmed: false },
      { ...visualEvidence, approximate: false },
      { ...visualEvidence, source: 'survey' },
      { ...visualEvidence, phase_note: '' },
      { ...visualEvidence, independent_coordinates: true },
      { ...visualEvidence, transform: { ...visualEvidence.transform, latitude: null } },
      { ...visualEvidence, transform: { ...visualEvidence.transform, rotation: 181 } },
      { ...visualEvidence, transform: { ...visualEvidence.transform, span_metres: 2001 } },
      { ...visualEvidence, transform: { ...visualEvidence.transform, longitude: 180 } },
      { ...visualEvidence, transform: { ...visualEvidence.transform, extra: 1 } },
    ]) {
      await db.exec('savepoint invalid_visual');
      await assert.rejects(saveVisual(revision, payload));
      await db.exec('rollback to invalid_visual');
    }
    assert.equal((await db.query('select * from public.layout_alignment_drafts')).rows.length, 0);
    await saveVisual(revision);
    await assert.rejects(
      saveVisual(revision, { ...visualEvidence, phase_note: 'Different draft same retry key' }),
      /already used/,
    );
  });
});

test('restoring a temporary map allowance preserves actual counts and blocks further requests', async () => {
  await asUser(ids.admin, async () => {
    await db.exec('reset role');
    await db.exec(
      "update private.map_preview_budget set enabled=true,day_limit=2000,day_used=1000,usage_day=(clock_timestamp() at time zone 'UTC')::date,usage_minute=date_trunc('minute',clock_timestamp()),minute_used=0",
    );
    await identify(ids.admin);
    let result = (
      await db.query<{ budget: { allowed: boolean; day_used: number; day_limit: number } }>(
        "select public.map_preview_budget('reserve') as budget",
      )
    ).rows[0].budget;
    assert.equal(result.allowed, true);
    assert.equal(result.day_used, 1001);
    assert.equal(result.day_limit, 2000);
    await db.exec('reset role');
    await db.exec('update private.map_preview_budget set day_limit=1000');
    await identify(ids.admin);
    result = (
      await db.query<{ budget: { allowed: boolean; day_used: number; day_limit: number } }>(
        "select public.map_preview_budget('reserve') as budget",
      )
    ).rows[0].budget;
    assert.equal(result.allowed, false);
    assert.equal(result.day_used, 1001);
    assert.equal(result.day_limit, 1000);
    await assert.rejects(
      db.exec('update private.map_preview_budget set day_limit=2000'),
      /permission denied/,
    );
  });
});

async function inventoryFixture(reviewed = true) {
  await preparedSource();
  await identify(ids.admin);
  const revision = await importTestLayout();
  const plot = (
    await db.query<{ plot_id: string }>(
      'select plot_id from public.plot_geometries where layout_revision_id=$1',
      [revision],
    )
  ).rows[0].plot_id;
  if (reviewed)
    await db.query('select public.review_layout($1,true,$2)', [revision, 'Test local plan review']);
  return plot;
}
async function saveInventory(
  plot: string,
  status: string,
  version: number,
  key: string = crypto.randomUUID(),
) {
  return (
    await db.query<{
      value: { status: string; version: number; updated_by: string; project_id: string };
    }>('select public.save_plot_availability($1,$2,$3,$4) as value', [plot, status, version, key])
  ).rows[0].value;
}
test('availability is tenant scoped, starts unset and allows sales on reviewed layouts', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture();
    assert.equal((await db.query('select * from public.plot_inventory')).rows.length, 0);
    await identify(ids.salesA);
    const saved = await saveInventory(plot, 'available', 0);
    assert.equal(saved.status, 'available');
    assert.equal(saved.version, 1);
    assert.equal(saved.updated_by, ids.salesA);
    assert.equal(saved.project_id, ids.projectA);
    assert.equal((await db.query('select * from public.inventory_events')).rows.length, 1);
    await identify(ids.ownerB);
    assert.equal((await db.query('select * from public.plot_inventory')).rows.length, 0);
    assert.equal((await db.query('select * from public.inventory_events')).rows.length, 0);
    await assert.rejects(saveInventory(plot, 'sold', 1), /access denied/);
  }));
test('inventory retry keys prevent duplicate events and stale saves cannot overwrite another edit', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture();
    const key = crypto.randomUUID();
    await saveInventory(plot, 'available', 0, key);
    const retry = await saveInventory(plot, 'available', 0, key);
    assert.equal(retry.version, 1);
    assert.equal((await db.query('select * from public.inventory_events')).rows.length, 1);
    await identify(ids.ownerA);
    await saveInventory(plot, 'hold', 1);
    await identify(ids.admin);
    assert.equal(
      (await saveInventory(plot, 'available', 0, key)).status,
      'hold',
      'retry returns current truth without reverting a later save',
    );
    await db.exec('savepoint stale');
    await assert.rejects(saveInventory(plot, 'sold', 1), /Availability changed/);
    await db.exec('rollback to stale');
    const state = (
      await db.query<{ status: string; version: number }>(
        'select status,version from public.plot_inventory',
      )
    ).rows[0];
    assert.deepEqual(state, { status: 'hold', version: 2 });
    assert.equal((await db.query('select * from public.inventory_events')).rows.length, 2);
    await assert.rejects(saveInventory(plot, 'sold', 0, key), /already used/);
  }));
test('sales cannot change unreviewed plots and direct availability/history writes are denied', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture(false);
    await identify(ids.salesA);
    await db.exec('savepoint denied');
    await assert.rejects(saveInventory(plot, 'available', 0), /reviewed layout/);
    await db.exec('rollback to denied');
    await identify(ids.ownerA);
    await saveInventory(plot, 'hold', 0);
    await db.exec('savepoint denied');
    await assert.rejects(
      db.exec("update public.plot_inventory set status='sold'"),
      /permission denied/,
    );
    await db.exec('rollback to denied');
    await assert.rejects(db.exec('delete from public.inventory_events'), /permission denied/);
  }));
test('retired plots and invalid availability values cannot mutate inventory', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture();
    await db.exec('savepoint invalid');
    await assert.rejects(saveInventory(plot, 'free', 0), /Invalid inventory/);
    await db.exec('rollback to invalid');
    await db.exec('reset role');
    await db.query('update public.plots set retired_at=now() where id=$1', [plot]);
    await identify(ids.admin);
    await assert.rejects(saveInventory(plot, 'sold', 0), /retired/);
  }));

async function savePricesTest(rows: unknown[], key = crypto.randomUUID()) {
  return db.query('select public.save_plot_prices($1,$2,$3)', [
    ids.projectA,
    JSON.stringify(rows),
    key,
  ]);
}
async function availabilityBatchFixture(reviewed = true) {
  await preparedSource();
  await identify(ids.admin);
  const revision = await importTestLayout(layoutKey, {
    plots: [
      layoutPayload.plots[0],
      {
        ...layoutPayload.plots[0],
        key: 'plot-two',
        label: '2',
        ring: [
          [2, 0],
          [3, 0],
          [3, 1],
          [2, 1],
          [2, 0],
        ],
      },
    ],
  });
  if (reviewed)
    await db.query('select public.review_layout($1,true,$2)', [revision, 'Batch test review']);
  return (
    await db.query<{ plot_id: string }>(
      'select plot_id from public.plot_geometries where layout_revision_id=$1 order by plot_id',
      [revision],
    )
  ).rows.map((row) => row.plot_id);
}
async function saveInventoryBatch(changes: unknown[], projectId = ids.projectA) {
  return (
    await db.query<{ value: { plot_id: string; status: string; version: number }[] }>(
      'select public.save_plot_availability_batch($1,$2) as value',
      [projectId, JSON.stringify(changes)],
    )
  ).rows[0].value;
}
test('sales availability batches save together, preserve audit identity and replay without duplicate changes', () =>
  asUser(ids.admin, async () => {
    const plots = await availabilityBatchFixture();
    const changes = plots.map((plot_id) => ({
      plot_id,
      status: 'available',
      version: 0,
      request_key: crypto.randomUUID(),
    }));
    await identify(ids.salesA);
    assert.equal((await saveInventoryBatch(changes)).length, 2);
    await saveInventoryBatch(changes);
    const events = (
      await db.query<{ actor_id: string; version: number }>(
        'select actor_id,version from public.inventory_events',
      )
    ).rows;
    assert.equal(events.length, 2);
    assert.ok(events.every((event) => event.actor_id === ids.salesA && event.version === 1));
    await identify(ids.admin);
    await saveInventory(plots[0], 'hold', 1);
    await identify(ids.salesA);
    assert.equal(
      (await saveInventoryBatch(changes))[0].status,
      'hold',
      'a retry never overwrites a later team update',
    );
    assert.equal((await db.query('select * from public.inventory_events')).rows.length, 3);
  }));
test('a stale plot rolls back every other availability change in the batch', () =>
  asUser(ids.admin, async () => {
    const plots = await availabilityBatchFixture();
    await saveInventory(plots[1], 'hold', 0);
    const changes = plots.map((plot_id) => ({
      plot_id,
      status: 'sold',
      version: 0,
      request_key: crypto.randomUUID(),
    }));
    await denied(() => saveInventoryBatch(changes), /Availability changed/);
    const saved = (
      await db.query<{ plot_id: string; status: string }>(
        'select plot_id,status from public.plot_inventory',
      )
    ).rows;
    assert.deepEqual(saved, [{ plot_id: plots[1], status: 'hold' }]);
    assert.equal((await db.query('select * from public.inventory_events')).rows.length, 1);
  }));
test('batch permissions retain review, tenant, project, duplicate and payload boundaries', () =>
  asUser(ids.admin, async () => {
    const plots = await availabilityBatchFixture(false);
    const changes = plots.map((plot_id) => ({
      plot_id,
      status: 'hold',
      version: 0,
      request_key: crypto.randomUUID(),
    }));
    await identify(ids.salesA);
    await denied(() => saveInventoryBatch(changes), /reviewed layout/);
    await identify(ids.ownerB);
    await denied(() => saveInventoryBatch(changes), /access denied/);
    await identify(null);
    await denied(() => saveInventoryBatch(changes), /permission denied/);
    await identify(ids.admin);
    await denied(() => saveInventoryBatch(changes, ids.projectB), /outside this project/);
    await denied(() => saveInventoryBatch([changes[0], changes[0]]), /unique plots/);
    await denied(
      () =>
        saveInventoryBatch([
          changes[0],
          { ...changes[0], plot_id: changes[0].plot_id.toUpperCase() },
        ]),
      /unique plots/,
    );
    await denied(() => saveInventoryBatch([]), /unique plots/);
    await denied(
      () => saveInventoryBatch([{ ...changes[0], status: 'free' }]),
      /Invalid inventory/,
    );
    await identify(ids.ownerA);
    assert.equal((await saveInventoryBatch(changes)).length, 2);
  }));
test('price batches are atomic, idempotent, audited and reject stale versions', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture();
    const row = { plot_id: plot, amount_paise: 123456, basis: 'sq_ft', version: 0 };
    const key = crypto.randomUUID();
    await savePricesTest([row], key);
    await savePricesTest([row], key);
    assert.equal((await db.query('select * from public.price_events')).rows.length, 1);
    await db.exec('savepoint stale');
    await assert.rejects(savePricesTest([row]), /Price changed/);
    await db.exec('rollback to stale');
    await db.exec('savepoint invalid');
    await assert.rejects(
      savePricesTest([
        { ...row, version: 1, amount_paise: 5 },
        { ...row, plot_id: crypto.randomUUID() },
      ]),
      /Unknown or retired/,
    );
    await db.exec('rollback to invalid');
    assert.equal(
      (await db.query<{ amount_paise: number }>('select amount_paise from public.plot_prices'))
        .rows[0].amount_paise,
      123456,
    );
    assert.equal((await db.query('select * from public.price_events')).rows.length, 1);
  }));
test('price editing is owner/admin only with tenant isolation and no direct writes', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture();
    const row = { plot_id: plot, amount_paise: 0, basis: 'total', version: 0 };
    await identify(ids.salesA);
    await db.exec('savepoint denied');
    await assert.rejects(savePricesTest([row]), /developer access/);
    await db.exec('rollback to denied');
    await identify(ids.ownerA);
    await savePricesTest([row]);
    await identify(ids.ownerB);
    assert.equal((await db.query('select * from public.plot_prices')).rows.length, 0);
    await db.exec('savepoint denied');
    await assert.rejects(savePricesTest([row]), /developer access/);
    await db.exec('rollback to denied');
    await identify(ids.ownerA);
    await db.exec('savepoint denied');
    await assert.rejects(
      db.exec('update public.plot_prices set amount_paise=2'),
      /permission denied/,
    );
    await db.exec('rollback to denied');
    await savePricesTest([{ ...row, amount_paise: null, version: 1 }]);
    assert.equal(
      (await db.query<{ amount_paise: null }>('select amount_paise from public.plot_prices'))
        .rows[0].amount_paise,
      null,
    );
  }));

test('pricing validates units, bounds, duplicate IDs and retired plots without partial batches', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture();
    const row = { plot_id: plot, amount_paise: 50, basis: 'total', version: 0 };
    for (const rows of [
      [{ ...row, basis: 'acre' }],
      [{ ...row, amount_paise: -1 }],
      [row, row],
      [{ ...row, amount_paise: 1.2 }],
    ]) {
      await db.exec('savepoint invalid_price');
      await assert.rejects(savePricesTest(rows));
      await db.exec('rollback to invalid_price');
    }
    assert.equal((await db.query('select * from public.price_batches')).rows.length, 0);
    await db.exec('reset role');
    await db.query('update public.plots set retired_at=now() where id=$1', [plot]);
    await identify(ids.admin);
    await assert.rejects(savePricesTest([row]), /retired/);
  }));

async function enquiryFixture() {
  const plot = await inventoryFixture();
  const revision = (
    await db.query<{ layout_revision_id: string }>(
      'select layout_revision_id from public.plot_geometries where plot_id=$1',
      [plot],
    )
  ).rows[0].layout_revision_id;
  return { plot, revision };
}
async function sendEnquiry(
  revision: string,
  plot: string | null,
  key = crypto.randomUUID(),
  consent = true,
  name = 'Test Buyer',
) {
  return (
    await db.query<{ id: string }>(
      'select public.submit_enquiry($1,$2,$3,$4,$5,$6,$7,$8,$9) as id',
      [
        ids.projectA,
        revision,
        plot,
        name,
        '+919876543210',
        '',
        'A site visit please',
        consent,
        key,
      ],
    )
  ).rows[0].id;
}
test('viewer inventory snapshot scopes revisions, exposes no actors and respects price visibility', () =>
  asUser(ids.admin, async () => {
    const { plot, revision } = await enquiryFixture();
    await saveInventory(plot, 'available', 0);
    await savePricesTest([{ plot_id: plot, amount_paise: 12345, basis: 'total', version: 0 }]);
    const snapshot = async () =>
      (
        await db.query<{ value: { plots: Record<string, unknown>[] } }>(
          'select public.viewer_inventory_snapshot($1,$2) as value',
          [ids.projectA, revision],
        )
      ).rows[0].value;
    const hidden = (await snapshot()).plots[0];
    assert.equal(hidden.status, 'available');
    assert.equal(hidden.price, null);
    assert.equal(hidden.price_updated_at, null);
    assert.equal(hidden.updated_by, undefined);
    const poll = async (version: string | null) =>
      (
        await db.query<{ value: { version: string; plots?: { price: unknown }[] } }>(
          'select public.poll_viewer_inventory($1,$2,$3) as value',
          [ids.projectA, revision, version],
        )
      ).rows[0].value;
    const baseline = await poll(null);
    assert.equal((await poll(baseline.version)).plots, undefined);
    await db.query('update public.projects set show_prices=true where id=$1', [ids.projectA]);
    assert.deepEqual((await snapshot()).plots[0].price, { amount_paise: 12345, basis: 'total' });
    await identify(ids.salesA);
    assert.equal((await snapshot()).plots.length, 1);
    const visible = await poll(baseline.version);
    assert.notEqual(visible.version, baseline.version);
    assert.deepEqual(visible.plots?.[0].price, { amount_paise: 12345, basis: 'total' });
    await identify(ids.ownerB);
    await denied(snapshot, /access denied/);
    await assert.rejects(poll(visible.version), /access denied/);
  }));
test('enquiries save once, record consent, isolate PII and audit optimistic status changes', () =>
  asUser(ids.admin, async () => {
    const { plot, revision } = await enquiryFixture();
    const key = crypto.randomUUID();
    await identify(ids.salesA);
    const id = await sendEnquiry(revision, plot, key);
    assert.equal(await sendEnquiry(revision, plot, key), id);
    const lead = (
      await db.query<{ consent_at: string; source: string; version: number }>(
        'select * from public.enquiries',
      )
    ).rows[0];
    assert.ok(lead.consent_at);
    assert.equal(lead.source, 'private_preview');
    assert.equal(lead.version, 1);
    const updateKey = crypto.randomUUID();
    const update = () =>
      db.query('select public.update_enquiry_status($1,$2,$3,$4)', [id, 'contacted', 1, updateKey]);
    await update();
    await update();
    assert.equal((await db.query('select * from public.enquiry_events')).rows.length, 1);
    await db.exec('savepoint stale');
    await assert.rejects(
      db.query('select public.update_enquiry_status($1,$2,$3,$4)', [
        id,
        'closed',
        1,
        crypto.randomUUID(),
      ]),
      /changed/,
    );
    await db.exec('rollback to stale');
    await identify(ids.ownerB);
    assert.equal((await db.query('select * from public.enquiries')).rows.length, 0);
    assert.equal((await db.query('select * from public.enquiry_events')).rows.length, 0);
    await db.exec('savepoint denied');
    await assert.rejects(update(), /access denied/);
    await db.exec('rollback to denied');
    await identify(ids.ownerA);
    assert.equal((await db.query('select * from public.enquiries')).rows.length, 1);
    await assert.rejects(
      db.exec("update public.enquiries set status='closed'"),
      /permission denied/,
    );
  }));
test('enquiry boundaries reject missing consent, foreign plots, changed retries and rate excess', () =>
  asUser(ids.admin, async () => {
    const { plot, revision } = await enquiryFixture();
    async function rejects(run: () => Promise<unknown>, pattern: RegExp) {
      await db.exec('savepoint invalid');
      await assert.rejects(run(), pattern);
      await db.exec('rollback to invalid');
    }
    await rejects(
      () => sendEnquiry(revision, plot, crypto.randomUUID(), false),
      /permission is required/,
    );
    await rejects(() => sendEnquiry(revision, crypto.randomUUID()), /Unknown plot/);
    const key = crypto.randomUUID();
    await sendEnquiry(revision, null, key);
    await rejects(() => sendEnquiry(revision, null, key, true, 'Other Buyer'), /already used/);
    for (let i = 0; i < 4; i++) await sendEnquiry(revision, null);
    await rejects(() => sendEnquiry(revision, null), /Please wait/);
    await identify(null);
    await rejects(() => sendEnquiry(revision, null), /permission denied/);
    await identify(ids.outsider);
    await rejects(() => sendEnquiry(revision, null), /access denied/);
  }));
test('unreviewed inventory and enquiries are visible only to project managers', () =>
  asUser(ids.admin, async () => {
    const plot = await inventoryFixture(false);
    const revision = (
      await db.query<{ layout_revision_id: string }>(
        'select layout_revision_id from public.plot_geometries where plot_id=$1',
        [plot],
      )
    ).rows[0].layout_revision_id;
    await identify(ids.salesA);
    await db.exec('savepoint denied');
    await assert.rejects(sendEnquiry(revision, plot), /access denied/);
    await db.exec('rollback to denied');
    await db.exec('savepoint denied');
    await assert.rejects(
      db.query('select public.viewer_inventory_snapshot($1,$2)', [ids.projectA, revision]),
      /access denied/,
    );
    await db.exec('rollback to denied');
    await identify(ids.ownerA);
    await sendEnquiry(revision, plot);
  }));

async function publishedFixture() {
  const { plot, revision } = await enquiryFixture();
  await db.query('update public.projects set description=$1 where id=$2', [
    'Buyer description',
    ids.projectA,
  ]);
  const key = crypto.randomUUID();
  const result = await db.query<{ id: string }>(
    'select public.publish_project($1,$2,0,$3,false,false,false,true) as id',
    [ids.projectA, revision, key],
  );
  const publicId = (
    await db.query<{ public_id: string }>('select public_id from public.projects where id=$1', [
      ids.projectA,
    ])
  ).rows[0].public_id;
  return { plot, revision, edition: result.rows[0].id, publicId, key };
}
async function denied(run: () => Promise<unknown>, pattern: RegExp) {
  await db.exec('savepoint denial');
  await assert.rejects(run, pattern);
  await db.exec('rollback to savepoint denial');
}
test('owner edits plot dimensions for the next edition with stale-write and access checks', () =>
  asUser(ids.admin, async () => {
    const { plot, revision, publicId } = await publishedFixture();
    const save = (expected: string, dimensions: string) =>
      db.query('select public.save_plot_dimensions($1,$2,$3,$4,$5)', [
        ids.projectA,
        revision,
        plot,
        expected,
        dimensions,
      ]);
    const publishedDimensions = async () =>
      (
        await db.query<{ dimensions: string | null }>(
          "select public.published_project($1)#>>'{data,plots,0,sourceDimensions}' as dimensions",
          [publicId],
        )
      ).rows[0].dimensions;

    await identify(ids.salesA);
    await denied(() => save('', '36 ft × 25 ft'), /manager access required/);
    await identify(ids.ownerB);
    await denied(() => save('', '36 ft × 25 ft'), /manager access required/);
    await identify(ids.ownerA);
    await save('', '36 ft × 25 ft');
    await save('', '36 ft × 25 ft');
    await denied(() => save('', '38 ft × 25 ft'), /Measurements changed/);
    await db.query("update public.projects set description='Unpublished draft' where id=$1", [
      ids.projectA,
    ]);
    await identify(null);
    assert.equal(await publishedDimensions(), null);

    await identify(ids.ownerA);
    const key = crypto.randomUUID();
    const publish = (version: number, requestKey: string) =>
      db.query<{ edition_id: string }>(
        'select public.publish_plot_dimensions($1,$2,$3) as edition_id',
        [ids.projectA, version, requestKey],
      );
    const published = (await publish(1, key)).rows[0].edition_id;
    assert.equal((await publish(1, key)).rows[0].edition_id, published);
    await denied(() => publish(1, crypto.randomUUID()), /Publication changed/);
    await save('36 ft × 25 ft', '');
    await identify(null);
    assert.equal(await publishedDimensions(), '36 ft × 25 ft');
    const description = await db.query<{ value: string }>(
      "select public.published_project($1)#>>'{data,project,description}' as value",
      [publicId],
    );
    assert.equal(description.rows[0].value, 'Buyer description');
    await identify(ids.ownerA);
    await publish(2, crypto.randomUUID());
    await identify(null);
    assert.equal(await publishedDimensions(), null);
  }));

test('republishing shows reviewed changes at the same buyer QR URL', () =>
  asUser(ids.admin, async () => {
    const f = await publishedFixture();
    await db.query(
      "insert into public.amenities(organisation_id,project_id,name,status) values ($1,$2,'Proposed clubhouse','proposed')",
      [ids.orgA, ids.projectA],
    );
    await db.query(
      "insert into public.amenities(organisation_id,project_id,name,status) values ($1,$2,'Archived facility','existing')",
      [ids.orgA, ids.projectA],
    );
    await db.query("update public.amenities set is_active=false where name='Archived facility'");
    const read = async () =>
      (
        await db.query<{ s: import('../src/features/publishing/model').PublicSnapshot }>(
          'select public.published_project($1) as s',
          [f.publicId],
        )
      ).rows[0].s;
    const origin = 'https://apexplot-staging-apex-plot.vercel.app';
    const originalQrUrl = buyerShareUrl(f.publicId, origin);
    assert.equal(originalQrUrl, `${origin}/p/${f.publicId}`);
    await identify(null);
    const before = await read();
    assert.deepEqual(before.data.amenities, []);
    await identify(ids.admin);
    await db.query('update public.projects set name=$1 where id=$2', [
      'Renamed buyer project',
      ids.projectA,
    ]);
    await db.query('select public.publish_project($1,$2,1,$3,false,true,false,true)', [
      ids.projectA,
      f.revision,
      crypto.randomUUID(),
    ]);
    await identify(null);
    const after = await read();
    assert.notEqual(after.publicationId, before.publicationId);
    assert.equal(after.data.project.name, 'Renamed buyer project');
    assert.equal(buyerShareUrl(after.publicId, origin), originalQrUrl);
    const amenities = after.data.amenities;
    assert.equal(amenities.length, 1);
    assert.equal(amenities[0].name, 'Proposed clubhouse');
    assert.equal(amenities[0].status, 'proposed');
  }));
test('public editions whitelist content, stay immutable and revoke without exposing private rows', () =>
  asUser(ids.admin, async () => {
    const f = await publishedFixture();
    await db.query('update public.projects set description=$1 where id=$2', [
      'PRIVATE DRAFT CHANGED',
      ids.projectA,
    ]);
    await identify(null);
    const read = async () =>
      (
        await db.query<{ s: import('../src/features/publishing/model').PublicSnapshot | null }>(
          'select public.published_project($1) as s',
          [f.publicId],
        )
      ).rows[0].s;
    const snapshot = (await read())!;
    assert.equal(snapshot.data.project.description, 'Buyer description');
    assert.equal(snapshot.data.plots[0].note, '');
    assert.equal(snapshot.placement, null);
    assert.deepEqual(snapshot.data.assets, []);
    assert.equal('organisation_id' in snapshot.data.project, false);
    for (const table of [
      'projects',
      'plot_inventory',
      'enquiries',
      'project_publications',
      'project_publication_state',
      'project_enquiry_settings',
      'enquiry_notifications',
    ])
      await denied(() => db.query(`select * from public.${table}`), /permission denied/);
    await identify(ids.ownerB);
    await denied(
      () =>
        db.query('select public.publish_project($1,$2,1,$3,false,false,false,true)', [
          ids.projectA,
          f.revision,
          crypto.randomUUID(),
        ]),
      /access denied/,
    );
    await identify(ids.admin);
    await db.query('select public.set_project_publication($1,null,1)', [ids.projectA]);
    await identify(null);
    assert.equal(await read(), null);
    await denied(
      () => db.query('select public.published_inventory($1,$2)', [f.publicId, f.edition]),
      /unavailable/,
    );
    await identify(ids.admin);
    await db.query('select public.set_project_publication($1,$2,2)', [ids.projectA, f.edition]);
    await identify(null);
    assert.equal((await read())?.publicationId, f.edition);
  }));
test('public inventory follows saved changes, hides prices and rejects superseded editions', () =>
  asUser(ids.admin, async () => {
    const f = await publishedFixture();
    await saveInventory(f.plot, 'hold', 0);
    await identify(null);
    const read = async () =>
      (
        await db.query<{ s: { plots: { status: string; price: unknown }[] } }>(
          'select public.published_inventory($1,$2) as s',
          [f.publicId, f.edition],
        )
      ).rows[0].s;
    assert.equal((await read()).plots[0].status, 'hold');
    assert.equal((await read()).plots[0].price, null);
    const poll = async (version: string | null) =>
      (
        await db.query<{ s: { version: string; plots?: { status: string }[] } }>(
          'select public.poll_published_inventory($1,$2,$3) as s',
          [f.publicId, f.edition, version],
        )
      ).rows[0].s;
    const first = await poll(null);
    assert.match(first.version, /^[0-9a-f-]{36}:(?:initial|[0-9a-f-]{36}):(true|false)$/);
    assert.equal(first.plots?.[0].status, 'hold');
    assert.equal((await poll(first.version)).plots, undefined);
    await identify(ids.admin);
    await saveInventory(f.plot, 'available', 1);
    await identify(null);
    assert.equal((await read()).plots[0].status, 'available');
    const updated = await poll(first.version);
    assert.notEqual(updated.version, first.version);
    assert.equal(updated.plots?.[0].status, 'available');
    await identify(ids.admin);
    await db.query('select public.publish_project($1,$2,1,$3,false,false,false,true)', [
      ids.projectA,
      f.revision,
      crypto.randomUUID(),
    ]);
    await identify(null);
    await denied(() => read(), /unavailable/);
    await denied(() => poll(updated.version), /unavailable/);
  }));
async function publicLead(
  f: { publicId: string; edition: string; plot: string },
  key = crypto.randomUUID(),
  consent = true,
  plot: string | null = f.plot,
  name = 'Public test buyer',
) {
  return (
    await db.query<{ id: string }>(
      'select public.submit_public_enquiry($1,$2,$3,$4,$5,$6,$7,$8,$9) as id',
      [f.publicId, f.edition, plot, name, '+12025550123', '', 'Public test only', consent, key],
    )
  ).rows[0].id;
}
test('product analytics deduplicates buyer visits, verifies saved enquiries and restricts the report', () =>
  asUser(ids.admin, async () => {
    const project = await publishedFixture();
    const firstVisit = crypto.randomUUID();
    const secondVisit = crypto.randomUUID();
    const record = (visit: string, step: string, reference: string | null = null) =>
      db.query('select public.record_buyer_analytics($1,$2,$3,$4,$5)', [
        project.publicId,
        project.edition,
        visit,
        step,
        reference,
      ]);
    const report = () =>
      db.query<{ summary: { buyer: Record<string, number>; workspace: Record<string, number> } }>(
        'select public.product_analytics() as summary',
      );
    const projectReport = async (projectId: string) =>
      (
        await db.query<{ summary: BuyerAnalyticsSummary }>(
          'select public.project_buyer_analytics($1) as summary',
          [projectId],
        )
      ).rows[0].summary;

    await identify(null);
    await record(firstVisit, 'map_viewed');
    await record(firstVisit, 'map_viewed');
    await record(firstVisit, 'plot_opened');
    await record(firstVisit, 'whatsapp_opened');
    await record(firstVisit, 'whatsapp_opened');
    await record(firstVisit, 'enquiry_opened');
    await record(secondVisit, 'enquiry_opened');
    await denied(
      () => record(firstVisit, 'enquiry_saved', crypto.randomUUID()),
      /Confirmed enquiry/,
    );
    const lead = await publicLead(project);
    await record(firstVisit, 'enquiry_saved', lead);
    await record(firstVisit, 'enquiry_saved', lead);
    await denied(() => report(), /permission denied/);

    await identify(ids.ownerA);
    await denied(() => report(), /Platform operator access required/);
    await identify(ids.admin);
    const { buyer, workspace } = (await report()).rows[0].summary;
    assert.deepEqual(buyer, {
      visits: 2,
      opened_plot: 1,
      opened_enquiry: 2,
      opened_whatsapp: 1,
      saved_enquiry: 1,
      total_enquiries: 1,
    });
    assert.equal(workspace.published, 1);
    assert.ok(workspace.prepared_layout >= workspace.published);
    assert.ok(workspace.projects >= workspace.prepared_layout);

    await db.exec('reset role');
    await db.query(
      `insert into private.buyer_analytics_visits(project_id, visit_id, started_at, opened_plot)
       values ($1, gen_random_uuid(), now() - interval '31 days', true),
              ($2, gen_random_uuid(), now(), true)`,
      [ids.projectA, ids.projectB],
    );
    await identify(ids.ownerA);
    assert.deepEqual(await projectReport(ids.projectA), buyer);
    await denied(() => projectReport(ids.projectB), /Project analytics access required/);
    await denied(
      () => db.exec('select * from private.buyer_analytics_visits'),
      /permission denied/,
    );
    await identify(ids.ownerB);
    assert.deepEqual(await projectReport(ids.projectB), {
      visits: 1,
      opened_plot: 1,
      opened_enquiry: 0,
      opened_whatsapp: 0,
      saved_enquiry: 0,
      total_enquiries: 0,
    });
    await denied(() => projectReport(ids.projectA), /Project analytics access required/);
    for (const account of [ids.salesA, ids.outsider, null]) {
      await identify(account);
      await denied(
        () => projectReport(ids.projectA),
        /Project analytics access required|permission denied/,
      );
    }
    await identify(ids.admin);
    assert.deepEqual(await projectReport(ids.projectA), buyer);

    await db.query('select public.set_project_publication($1, null, 1)', [ids.projectA]);
    await identify(null);
    await denied(() => record(secondVisit, 'plot_opened'), /Buyer page unavailable/);
  }));
test('anonymous enquiries are private, scoped, consented, idempotent and database rate limited', () =>
  asUser(ids.admin, async () => {
    const f = await publishedFixture();
    await identify(null);
    await denied(() => publicLead(f, crypto.randomUUID(), false), /Consent/);
    await denied(
      () => publicLead(f, crypto.randomUUID(), true, crypto.randomUUID()),
      /Unknown plot/,
    );
    const key = crypto.randomUUID(),
      lead = await publicLead(f, key);
    assert.equal(await publicLead(f, key), lead);
    await denied(() => publicLead(f, key, true, f.plot, 'Different payload'), /already used/);
    await publicLead(f);
    await publicLead(f);
    await denied(() => publicLead(f), /wait/);
    const notificationCounts = () =>
      db.query('select status, total::int from public.project_notification_counts($1)', [
        ids.projectA,
      ]);
    await denied(notificationCounts, /permission denied/);
    await identify(ids.ownerB);
    assert.equal((await db.query('select * from public.enquiries')).rows.length, 0);
    assert.deepEqual((await notificationCounts()).rows, []);
    await identify(ids.salesA);
    assert.deepEqual((await notificationCounts()).rows, []);
    await identify(ids.ownerA);
    assert.deepEqual((await notificationCounts()).rows, [{ status: 'queued', total: 3 }]);
    await identify(ids.admin);
    assert.deepEqual((await notificationCounts()).rows, [{ status: 'queued', total: 3 }]);
    const saved = (
      await db.query<{
        source: string;
        created_by: unknown;
        publication_id: string;
        consent_version: string;
      }>('select * from public.enquiries where id=$1', [lead])
    ).rows[0];
    assert.equal(saved.source, 'public_buyer');
    assert.equal(saved.created_by, null);
    assert.equal(saved.publication_id, f.edition);
    assert.equal(saved.consent_version, 'contact-v1');
    assert.equal((await db.query('select * from public.enquiry_notifications')).rows.length, 3);
    await db.query('select public.set_project_publication($1,null,1)', [ids.projectA]);
    await identify(null);
    await denied(() => publicLead(f), /unavailable/);
  }));
test('notification jobs are atomically queued, tenant guarded, leased, frozen and safe after uncertain delivery', () =>
  asUser(ids.admin, async () => {
    const f = await publishedFixture();
    await identify(null);
    await publicLead(f);
    await denied(
      () =>
        db.query('select public.claim_enquiry_notifications($1,$2,$3)', [
          ids.projectA,
          'team@example.test',
          'https://example.test',
        ]),
      /permission denied/,
    );
    await identify(ids.ownerB);
    await denied(
      () =>
        db.query('select public.save_enquiry_settings($1,$2)', [ids.projectA, 'team@example.test']),
      /access denied/,
    );
    await identify(ids.admin);
    const claim = async () =>
      (
        await db.query<{
          id: string;
          lease_id: string;
          payload: { to: string[] };
          attempts: number;
        }>('select * from public.claim_enquiry_notifications($1,$2,$3)', [
          ids.projectA,
          'team@example.test',
          'https://example.test',
        ])
      ).rows;
    assert.equal((await claim()).length, 0, 'no recipient means queued, not discarded');
    await db.query('select public.save_enquiry_settings($1,$2)', [
      ids.projectA,
      'first@example.test',
    ]);
    const job = (await claim())[0];
    assert.equal(job.payload.to[0], 'first@example.test');
    assert.equal((await claim()).length, 0);
    await db.query('select public.finish_enquiry_notification($1,$2,null,$3)', [
      job.id,
      job.lease_id,
      'uncertain',
    ]);
    await db.query('select public.save_enquiry_settings($1,$2)', [
      ids.projectA,
      'second@example.test',
    ]);
    await db.exec('reset role');
    await db.query(
      "update public.enquiry_notifications set available_at=now()-interval '1 minute' where id=$1",
      [job.id],
    );
    await identify(ids.admin);
    const retried = (await claim())[0];
    assert.equal(retried.payload.to[0], 'first@example.test');
    assert.notEqual(retried.lease_id, job.lease_id);
    await denied(
      () =>
        db.query('select public.finish_enquiry_notification($1,$2,$3,null)', [
          job.id,
          job.lease_id,
          'provider-id',
        ]),
      /lease changed/,
    );
    await db.query('select public.finish_enquiry_notification($1,$2,null,$3)', [
      job.id,
      retried.lease_id,
      'uncertain',
    ]);
    await db.exec('reset role');
    await db.query(
      "update public.enquiry_notifications set available_at=now()-interval '1 minute',first_attempt_at=now()-interval '24 hours' where id=$1",
      [job.id],
    );
    await identify(ids.admin);
    assert.equal((await claim()).length, 0);
    assert.equal(
      (
        await db.query<{ status: string }>(
          'select status from public.enquiry_notifications where id=$1',
          [job.id],
        )
      ).rows[0].status,
      'needs_review',
    );
  }));
test('public imagery admits eight simultaneous map opens and still enforces shared limits and publication access', () =>
  asUser(ids.admin, async () => {
    await db.exec('reset role');
    for (const file of [
      '202611140011_map_usage_categories.sql',
      '202611140018_public_maps.sql',
      '202612100025_map_request_burst.sql',
      '202612100026_server_map_reservations.sql',
      '202612160046_admin_project_controls.sql',
    ])
      await db.exec(
        (await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), 'utf8'))
          .replace(/^begin;/, '')
          .replace(/commit;\s*$/, ''),
      );
    await identify(ids.admin);
    const { plot, revision } = await enquiryFixture();
    await saveVisual(revision);
    const edition = (
      await db.query<{ id: string }>(
        'select public.publish_project($1,$2,0,$3,true,false,false,true) as id',
        [ids.projectA, revision, crypto.randomUUID()],
      )
    ).rows[0].id;
    const publicId = (
      await db.query<{ public_id: string }>('select public_id from public.projects where id=$1', [
        ids.projectA,
      ])
    ).rows[0].public_id;
    await db.query("select public.map_preview_budget('enable')");
    const reserve = async (kind = 'tiles') =>
      (
        await db.query<{
          b: {
            allowed: boolean;
            blocked_by: string | null;
            minute_used: number;
            minute_limit: number;
            usage: { tiles: { used: number } };
          };
        }>('select public.reserve_published_map_request($1,$2,$3) as b', [publicId, edition, kind])
      ).rows[0].b;
    await identify(null);
    await denied(() => reserve(), /permission denied/);
    await identify(ids.admin);
    await denied(() => reserve(), /permission denied/);
    await db.exec('reset role; set local role service_role');
    const opens = await Promise.all(
      Array.from({ length: 8 }, async () => {
        const metadata = await Promise.all(Array.from({ length: 3 }, () => reserve('metadata')));
        const tiles = await Promise.all(Array.from({ length: 50 }, () => reserve()));
        return [...metadata, ...tiles];
      }),
    );
    const reservations = opens.flat();
    assert.equal(reservations.filter((budget) => budget.allowed).length, 424);
    assert.ok(reservations.some((budget) => budget.minute_used > 120));
    assert.ok(reservations.every((budget) => budget.minute_limit === 700));
    assert.equal(Math.max(...reservations.map((budget) => budget.usage.tiles.used)), 400);
    await denied(() => reserve('search'), /unavailable/);
    await db.exec('reset role');
    await db.exec(
      "update private.map_preview_budget set minute_used=minute_limit-1,usage_minute=date_trunc('minute',clock_timestamp())",
    );
    await db.exec('set local role service_role');
    const lastSlots = await Promise.all([reserve(), reserve(), reserve()]);
    assert.equal(lastSlots.filter((budget) => budget.allowed).length, 1);
    assert.equal(lastSlots.filter((budget) => budget.blocked_by === 'minute').length, 2);
    await identify(ids.admin);
    const adminBudget = await db.query<{ b: { blocked_by: string } }>(
      "select public.map_preview_budget('reserve','search') as b",
    );
    assert.equal(adminBudget.rows[0].b.blocked_by, 'minute');
    await db.query("select public.map_preview_budget('disable')");
    await db.exec('reset role; set local role service_role');
    assert.equal((await reserve()).blocked_by, 'paused');
    await db.exec('reset role');
    await db.exec(
      'update private.map_preview_budget set enabled=true,tiles_used=tiles_limit,day_used=unclassified_used+tiles_limit+metadata_used+search_used,minute_used=0',
    );
    await db.exec('set local role service_role');
    assert.equal((await reserve()).blocked_by, 'tiles');
    assert.equal((await reserve('metadata')).allowed, true);
    await identify(ids.admin);
    await db.query(
      'select public.save_project_controls(id, updated_at, true, true, true, true) from public.projects where id=$1',
      [ids.projectA],
    );
    await db.exec('reset role; set local role service_role');
    await denied(() => reserve(), /Public map unavailable/);
    await denied(() => reserve('metadata'), /Public map unavailable/);
    await identify(ids.admin);
    await db.query('select public.set_project_publication($1,null,1)', [ids.projectA]);
    await db.exec('reset role; set local role service_role');
    await denied(() => reserve(), /unavailable/);
    assert.ok(plot);
  }));
test('map health groups repeated failures and limits reports to platform admins', () =>
  asUser(ids.admin, async () => {
    const { revision } = await enquiryFixture();
    await saveVisual(revision);
    const edition = (
      await db.query<{ id: string }>(
        'select public.publish_project($1,$2,0,$3,true,false,false,true) as id',
        [ids.projectA, revision, crypto.randomUUID()],
      )
    ).rows[0].id;
    const publicId = (
      await db.query<{ public_id: string }>('select public_id from public.projects where id=$1', [
        ids.projectA,
      ])
    ).rows[0].public_id;
    const report = async (details = true) =>
      (
        await db.query<{ health: MapHealthReport }>(
          'select public.map_health_report($1) as health',
          [details],
        )
      ).rows[0].health;
    const record = (stage: string, outcome: string, target = edition) =>
      db.query('select public.record_map_health($1,$2,$3,$4) from generate_series(1, 2)', [
        publicId,
        target,
        stage,
        outcome,
      ]);

    assert.deepEqual(
      (await report()).projects.map((project) => [project.id, project.last_issue]),
      [[ids.projectA, null]],
    );
    for (const user of [null, ids.ownerA, ids.salesA, ids.admin]) {
      await identify(user);
      if (user !== ids.admin) await denied(() => report(), /permission denied|Platform admin/);
      await denied(() => record('tiles', 'minute'), /permission denied/);
    }
    await db.exec('reset role; set local role service_role');
    await record('session', 'ready');
    await record('tiles', 'minute');
    await record('credits', 'provider');
    await record('tiles', 'unavailable', crypto.randomUUID());

    await identify(ids.admin);
    const health = await report();
    assert.equal(health.affected, 1);
    assert.ok(health.projects[0].last_ready);
    assert.ok(health.projects[0].last_issue);
    assert.deepEqual(health.events.map((event) => event.outcome).sort(), ['minute', 'provider']);
    assert.deepEqual(await report(false), { affected: 1, projects: [], events: [] });

    await db.query('select public.set_project_publication($1,null,1)', [ids.projectA]);
    await db.exec('reset role; set local role service_role');
    await record('tiles', 'unavailable');
    await identify(ids.admin);
    assert.equal((await report()).affected, 0);
    assert.equal((await report()).events.length, 2);
  }));
test('operations reports buyer health and notification delays without exposing lead contact data', () =>
  asUser(ids.admin, async () => {
    const project = await publishedFixture();
    await db.query('select public.save_enquiry_settings($1,$2)', [
      ids.projectA,
      'team@example.test',
    ]);
    const report = async () =>
      (
        await db.query<{ summary: OperationsReport }>(
          'select public.operations_report() as summary',
        )
      ).rows[0].summary;
    const observe = (
      operation: string,
      outcome: string,
      edition: string | null = project.edition,
      elapsed: number | null = null,
    ) =>
      db.query('select public.record_operation($1,$2,$3,$4,$5) from generate_series(1,2)', [
        project.publicId,
        edition,
        operation,
        outcome,
        elapsed,
      ]);

    for (const user of [null, ids.ownerA, ids.salesA, ids.admin]) {
      await identify(user);
      if (user !== ids.admin) await denied(report, /permission denied|Platform admin/);
      await denied(() => observe('buyer_link', 'unavailable'), /permission denied/);
    }
    await identify(null);
    const queued = await publicLead(project);
    const review = await publicLead(project);
    const sent = await publicLead(project);
    await db.exec('reset role');
    await db.query(
      "update public.enquiry_notifications set created_at=now()-interval '11 minutes' where enquiry_id=$1",
      [queued],
    );
    await db.query(
      "update public.enquiry_notifications set status='needs_review' where enquiry_id=$1",
      [review],
    );
    await db.query(
      "update public.enquiry_notifications set status='accepted' where enquiry_id=$1",
      [sent],
    );

    await db.exec('set local role service_role');
    await observe('buyer_link', 'ok');
    await observe('buyer_link', 'slow', project.edition, 2100);
    await observe('availability', 'unavailable');
    await db.exec(
      "reset role; update private.operations_events set bucket=bucket-interval '2 minutes', observed_at=observed_at-interval '2 minutes' where operation='availability'; set local role service_role",
    );
    await observe('availability', 'unavailable');
    await observe('enquiry_save', 'unavailable');
    await observe('enquiry_save', 'rate_limited');
    await observe('buyer_link', 'unavailable', crypto.randomUUID());
    await identify(ids.admin);

    const full = await report();
    const status = full.projects.find((p) => p.id === ids.projectA)!;
    assert.equal(status.published, true);
    assert.ok(status.buyer_ok_at);
    assert.equal(status.buyer_issue_at, null);
    assert.ok(status.availability_issue_at);
    assert.equal(status.buyer_response_ms, 2100);
    assert.equal(status.buyer_slow_minutes, 1);
    assert.equal(status.availability_failure_minutes, 2);
    assert.ok(status.enquiry_issue_at);
    assert.equal(status.saved_recently, 3);
    assert.equal(status.pending, 1);
    assert.equal(status.delayed, 1);
    assert.equal(status.needs_review, 1);
    assert.equal(status.has_notification_recipient, true);
    assert.ok(status.last_accepted_at);
    assert.equal(full.issues.length, 5);
    assert.doesNotMatch(JSON.stringify(full), /team@example\.test|12025550123|Public test buyer/);
    await denied(() => db.exec('select public.prune_health_events()'), /permission denied/);
    await db.exec(`reset role;
      update private.operations_events set observed_at = now() - interval '8 days'
      where operation = 'buyer_link' and outcome = 'slow';
      set local role service_role;
      select public.prune_health_events();
      reset role;
    `);
    const retained = await db.query<{ outcome: string }>(
      'select outcome from private.operations_events',
    );
    assert.equal(
      retained.rows.some((event) => event.outcome === 'slow'),
      false,
    );
    assert.equal(
      retained.rows.some((event) => event.outcome === 'unavailable'),
      true,
    );
    assert.equal(enquiryIssue('42501'), null);
    assert.equal(enquiryIssue('22023'), null);
    assert.equal(enquiryIssue('54000'), 'rate_limited');
    assert.equal(enquiryIssue('08006'), 'unavailable');

    await db.query('select public.set_project_publication($1,null,1)', [ids.projectA]);
    const unpublished = (await report()).projects.find((p) => p.id === ids.projectA)!;
    assert.equal(unpublished.published, false);
    assert.equal(unpublished.buyer_ok_at, null);
    assert.equal(unpublished.pending, 1);
  }));
test('published documents exclude sources, other tenants and revoked or archived objects', () =>
  asUser(ids.admin, async () => {
    const f = await publishedFixture();
    const document = crypto.randomUUID(),
      path = `${ids.orgA}/${ids.projectA}/${document}`;
    await db.query(
      "insert into public.project_files(id,organisation_id,project_id,kind,original_name,mime_type,size_bytes) values($1,$2,$3,'document','brochure.pdf','application/pdf',42)",
      [document, ids.orgA, ids.projectA],
    );
    await db.query(
      "insert into storage.objects(bucket_id,name,metadata) values('project-files',$1,$2)",
      [path, { size: 42, mimetype: 'application/pdf' }],
    );
    await db.query('select public.complete_project_file($1)', [document]);
    await db.query('update public.project_files set publish_requested=true where id=$1', [
      document,
    ]);
    await db.query('select public.publish_project($1,$2,1,$3,false,false,true,true)', [
      ids.projectA,
      f.revision,
      crypto.randomUUID(),
    ]);
    await identify(null);
    const asset = async (id = document) =>
      (
        await db.query<{ p: string | null }>('select public.published_asset($1,$2) as p', [
          f.publicId,
          id,
        ])
      ).rows[0].p;
    assert.equal(await asset(), path);
    assert.equal(await asset(fileId), null, 'source plan is never public');
    assert.equal((await db.query('select name from storage.objects')).rows.length, 1);
    await identify(ids.admin);
    await db.query('select public.archive_project_file($1,true)', [document]);
    await identify(null);
    assert.equal(await asset(), null);
    assert.equal((await db.query('select name from storage.objects')).rows.length, 0);
    await identify(ids.admin);
    await db.query('select public.archive_project_file($1,false)', [document]);
    await db.query('select public.set_project_publication($1,null,2)', [ids.projectA]);
    await identify(null);
    assert.equal(await asset(), null);
    assert.equal((await db.query('select name from storage.objects')).rows.length, 0);
  }));

test('buyer check reports require admin and only distinct current-edition checks count as failures', () =>
  asUser(ids.admin, async () => {
    const project = await publishedFixture();
    const report = async () =>
      (
        await db.query<{ report: Record<string, BuyerCheck> }>(
          'select public.buyer_checks_report() as report',
        )
      ).rows[0].report;
    const due = () =>
      db.query<{ public_id: string; edition_id: string }>(
        'select * from public.due_buyer_checks()',
      );
    const check = (offset: string, link: string, inventory: string, edition = project.edition) =>
      db.query('select public.store_buyer_check($1,$2,now()-$3::interval,$4,$5,220,$6)', [
        project.publicId,
        edition,
        offset,
        link,
        inventory,
        inventory === 'skipped' ? null : 140,
      ]);

    for (const user of [null, ids.ownerA, ids.salesA, ids.admin]) {
      await identify(user);
      if (user !== ids.admin) await denied(report, /permission denied|Platform admin/);
      await denied(due, /permission denied/);
      await denied(() => check('12 minutes', 'ok', 'ok'), /permission denied/);
    }
    assert.deepEqual(await report(), {});
    await db.exec('reset role; set local role service_role');
    assert.ok((await due()).rows.some((item) => item.edition_id === project.edition));
    await check('62 minutes', 'protected', 'skipped');
    await check('62 minutes', 'unavailable', 'unavailable');
    await identify(ids.admin);
    assert.equal((await report())[ids.projectA].link_streak, 1);
    assert.equal((await report())[ids.projectA].inventory_streak, 0);

    await db.exec('reset role; set local role service_role');
    await check('32 minutes', 'unavailable', 'protected');
    await identify(ids.admin);
    assert.equal((await report())[ids.projectA].link_streak, 2);
    assert.equal((await report())[ids.projectA].inventory_streak, 1);

    await db.exec('reset role; set local role service_role');
    assert.ok((await due()).rows.some((item) => item.edition_id === project.edition));
    await check('4 minutes', 'ok', 'unavailable');
    assert.equal(
      (await due()).rows.some((item) => item.edition_id === project.edition),
      false,
    );
    await identify(ids.admin);
    assert.equal((await report())[ids.projectA].link_streak, 0);
    assert.equal((await report())[ids.projectA].inventory_streak, 2);
    await db.exec('reset role; set local role service_role');
    await check('3 minutes', 'protected', 'skipped');
    await check('1 minute', 'ok', 'ok', crypto.randomUUID());
    await identify(ids.admin);
    assert.equal((await report())[ids.projectA].inventory_streak, 2);
    assert.equal((await report())[ids.projectA].inventory_result, 'unavailable');

    await db.exec('reset role; set local role service_role');
    await check('1 minute', 'ok', 'ok');
    await identify(ids.admin);
    assert.equal((await report())[ids.projectA].inventory_streak, 0);
    await db.query('select public.set_project_publication($1,null,1)', [ids.projectA]);
    assert.deepEqual(await report(), {});
  }));

test('infrastructure health totals app files and protects provider transfer snapshots', () =>
  asUser(ids.admin, async () => {
    await db.exec(`reset role;
      insert into storage.buckets(id,name,public) values ('other','Other',false);
      insert into storage.objects (bucket_id,name,metadata) values
        ('project-files','infra-one','{"size":1024}'),
        ('project-files','infra-two','{"size":"2048"}'),
        ('project-files','infra-invalid','{"size":"unknown"}'),
        ('other','unrelated','{"size":8192}');
    `);
    const report = async () =>
      (
        await db.query<{ report: InfrastructureHealth }>(
          'select public.infrastructure_health() as report',
        )
      ).rows[0].report;
    const save = (end = 'current_date + 15') =>
      db.exec(
        `select public.save_supabase_transfer_snapshot(current_date - 15, ${end}, 3900.5, 4100)`,
      );
    for (const user of [null, ids.ownerA, ids.salesA]) {
      await identify(user);
      await denied(report, /permission denied|Platform admin/);
      await denied(save, /permission denied|Platform admin/);
    }
    await identify(ids.admin);
    const initial = await report();
    assert.equal(initial.storage_bytes, 3072);
    assert.equal(initial.transfer, null);
    await denied(() => save('current_date - 16'), /Invalid transfer snapshot/);
    await save();
    const current = (await report()).transfer!;
    assert.equal(current.uncached_mb, 3900.5);
    assert.equal(current.cached_mb, 4100);
    assert.equal(current.current_period, true);
    assert.ok(current.recorded_at);
    await save('current_date - 1');
    assert.equal((await report()).transfer?.current_period, false);
  }));

test('buyer visibility hides public inventory and rejects enquiries while managers retain access', () =>
  asUser(ids.admin, async () => {
    await db.exec('reset role');
    const migration = await readFile(
      new URL('../supabase/migrations/202612160046_admin_project_controls.sql', import.meta.url),
      'utf8',
    );
    await db.exec(migration.replace(/^begin;/, '').replace(/commit;\s*$/, ''));
    await identify(ids.admin);
    const f = await publishedFixture();
    await saveInventory(f.plot, 'sold', 0);
    const poll = async (version: string | null) =>
      (
        await db.query<{
          s: { version: string; plots?: { status: string; inventory_updated_at: string | null }[] };
        }>('select public.poll_published_inventory($1,$2,$3) as s', [
          f.publicId,
          f.edition,
          version,
        ])
      ).rows[0].s;
    await identify(null);
    const before = await poll(null);
    assert.equal(before.plots?.[0].status, 'sold');
    const saveControls = (enabled: boolean) =>
      db.query(
        'select public.save_project_controls(id, updated_at, $2, $2, $2, not $2) from public.projects where id=$1',
        [ids.projectA, enabled],
      );
    await identify(ids.ownerA);
    await denied(() => saveControls(false), /Platform admin access required/);
    await identify(ids.admin);
    await saveControls(false);
    await identify(null);
    const hidden = await poll(before.version);
    assert.notEqual(hidden.version, before.version);
    assert.equal(hidden.plots?.[0].status, 'unknown');
    assert.equal(hidden.plots?.[0].inventory_updated_at, null);
    const snapshot = (
      await db.query<{ s: { data: { buyerVisibility: { status: boolean; enquiries: boolean } } } }>(
        'select public.published_project($1) as s',
        [f.publicId],
      )
    ).rows[0].s;
    assert.deepEqual(snapshot.data.buyerVisibility, {
      status: false,
      enquiries: false,
      introAnimation: false,
      mapDisabledForTesting: true,
    });
    await denied(() => publicLead(f), /Enquiries are unavailable/);
    await denied(
      () =>
        db.query('select private.published_inventory_before_visibility($1,$2)', [
          f.publicId,
          f.edition,
        ]),
      /permission denied/,
    );
    for (const user of [ids.salesA, ids.ownerB, ids.ownerA]) {
      await identify(user);
      await denied(
        () =>
          db.query('update public.projects set buyer_show_status=true where id=$1', [ids.projectA]),
        /permission denied/,
      );
    }
    await identify(ids.ownerA);
    assert.equal(
      (
        await db.query<{ status: string }>(
          'select status from public.plot_inventory where plot_id=$1',
          [f.plot],
        )
      ).rows[0].status,
      'sold',
    );
    await identify(ids.admin);
    await saveControls(true);
    await identify(null);
    assert.equal((await poll(hidden.version)).plots?.[0].status, 'sold');
    assert.ok(await publicLead(f));
  }));
