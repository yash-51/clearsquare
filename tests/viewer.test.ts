import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildViewerData,
  areaIn,
  areaText,
  matchingPlots,
  contactLinks,
  siteGoogleMapsUrl,
  type ViewerData,
} from '../src/features/viewer/model';
import { confirmedNetAreaSqFt, projectDisplayAreaUnit } from '../src/features/viewer/project-plot-areas';
import { createPlanScene } from '../src/features/viewer/scene';
import { createPlanArtwork, insideRing } from '../src/features/viewer/plan-artwork';
import { placeLayout } from '../src/features/alignment/visual-model';
import { viewerPadding } from '../src/features/viewer/viewport';
import { previewInventory } from '../src/features/viewer/sample-inventory';
import { createSitePresentation } from '../src/features/viewer/site-presentation';
import { projectIdentity } from '../src/features/viewer/project-identity';
import { getSiteContext, siteContextBounds } from '../src/features/viewer/site-context';
import { phaseRoadJunction, siteAccessGeometry } from '../src/features/viewer/site-access-geometry';
import { fromMercator, mercator } from '../src/features/alignment/model';
import { crystalCityImport } from '../src/features/layouts/sample';
import { projectSchema } from '../src/features/projects/validation';
import type {
  Project,
  LayoutRevision,
  PlotGeometry,
  ProjectFile,
  NearbyPlace,
} from '../src/lib/supabase/database.types';

test('Locate opens the saved site in Google Maps and falls back to entrance directions', () => {
  const directions = 'https://www.google.com/maps/dir/?api=1&destination=18.45,73.95';
  assert.equal(
    siteGoogleMapsUrl(directions, { latitude: 18.452, longitude: 73.95 }),
    'https://www.google.com/maps/search/?api=1&query=18.452,73.95',
  );
  assert.equal(siteGoogleMapsUrl(directions), directions);
  assert.equal(siteGoogleMapsUrl(null), null);
});

function fixture(projectId = 'project-a') {
  const layout = crystalCityImport();
  const project: Project = {
    ...projectSchema.parse({
      name: 'Example & Homes',
      description: 'Draft description',
      location_label: 'Pune',
      entrance_latitude: null,
      entrance_longitude: null,
      contact_name: '',
      contact_phone: '+91 98765 43210',
      contact_email: 'sales@example.test',
      whatsapp_phone: '+919876543210',
      highlights: 'First\nSecond',
      accent_color: '#17695e',
      area_unit: 'sq_ft',
      show_prices: false,
      perspective_enabled: true,
    }),
    id: projectId,
    organisation_id: `org-${projectId}`,
    public_id: 'public-placeholder',
    status: 'draft',
    created_by: 'private-actor',
    created_at: '2026-11-11',
    updated_at: '2026-11-11',
  };
  const revision: LayoutRevision = {
    id: `revision-${projectId}`,
    organisation_id: project.organisation_id,
    project_id: projectId,
    source_file_id: 'private-source',
    revision_number: 2,
    import_key: 'private-key',
    local_features: layout,
    validation_report: {
      errors: [],
      warnings: ['Alignment pending'],
      plot_count: 35,
      vertex_count: 0,
      validator: 'test',
    },
    status: 'ready_for_review',
    alignment_status: 'pending',
    prepared_by: 'private-preparer',
    created_at: '2026-11-11',
    reviewed_by: null,
    reviewed_at: null,
    review_note: 'Private review note',
  };
  const plots: PlotGeometry[] = layout.plots.map((p) => ({
    organisation_id: project.organisation_id,
    project_id: projectId,
    plot_id: `${projectId}-${p.key}`,
    layout_revision_id: revision.id,
    label: p.label,
    kind: p.kind,
    aliases: p.aliases,
    source_area: p.source_area,
    source_dimensions: p.label === '128' ? '36 ft × 25 ft' : '',
    area_unit: p.area_unit,
    note: p.note,
    local_geometry: p.ring,
  }));
  return { project, revision, plots };
}
function data(projectId = 'project-a'): ViewerData {
  const f = fixture(projectId);
  return buildViewerData(f.project, f.revision, f.plots, [], [], []);
}
test('private viewer carries source dimensions into the selected parcel', () => {
  const plots = data().plots;
  assert.equal(plots.find((plot) => plot.label === '128')?.sourceDimensions, '36 ft × 25 ft');
  assert.equal(plots.find((plot) => plot.label === '106')?.sourceDimensions, undefined);
});
test('sample inventory is opt-in, development-only and never changes source records', () => {
  const original = data();
  const snapshot = structuredClone(original);
  assert.equal(previewInventory(original, 'production', true), original);
  assert.equal(previewInventory(original, 'development', false), original);
  const sample = previewInventory(original, 'development', true);
  assert.equal(sample.sampleInventory, true);
  assert.deepEqual(
    new Set(sample.plots.map((plot) => plot.status)),
    new Set(['unknown', 'available', 'hold', 'sold']),
  );
  assert.ok(
    sample.plots.every(
      (plot) => plot.askingPrice?.startsWith('Example ₹') && plot.inventoryUpdatedAt === null,
    ),
  );
  assert.deepEqual(
    sample.plots.map(({ id, ring, sourceArea, label }) => ({ id, ring, sourceArea, label })),
    original.plots.map(({ id, ring, sourceArea, label }) => ({ id, ring, sourceArea, label })),
  );
  assert.deepEqual(original, snapshot);
});
test('site presentation follows the matching source plan and preserves source records', () => {
  const d = data(),
    snapshot = structuredClone(d);
  const site = createSitePresentation(d, (p) => p);
  assert.equal(site.outline.features.length, 1);
  assert.ok(site.trees.features.length > 0 && site.trees.features.length <= 2100);
  assert.ok(!('entrance' in site), 'the superseded Phase 2 entrance-side marker stays removed');
  assert.deepEqual(d, snapshot);
  const altered = structuredClone(d);
  altered.plots[0].ring[0][0] += 20;
  const unsupported = createSitePresentation(altered, (p) => p);
  assert.equal(unsupported.outline.features.length, 0);
  assert.equal(unsupported.trees.features.length, 0);
});
test('Phase 2 reference plots, roads, and gate belong only to Crystal City’s supplied revision', () => {
  const d = data();
  assert.equal(getSiteContext(d), null);
  d.project.id = '8b331a75-e4ec-4758-bd6e-1425d68d8341';
  d.revision.id = 'e9fcb6a5-c761-448c-ba52-117679edb5ba';
  const context = getSiteContext(d)!;
  assert.ok(context);
  const { plots, roads, labels } = context.phaseTwo;
  assert.equal(context.phaseTwo.status, 'sold');
  assert.equal(plots.features.length, 26);
  assert.equal(roads.features.length, 5);
  assert.equal(
    context.phaseTwo.artwork.labels.filter((label) => label.text === '15 FT ROAD').length,
    4,
  );
  assert.ok(context.phaseTwo.artwork.trees.features.length > 0);
  const treeVolumes = context.phaseTwo.artwork.treeVolumes.features;
  assert.ok(treeVolumes.some((feature) => feature.properties?.height > 4));
  assert.ok(treeVolumes.every((feature) => feature.properties?.height > feature.properties?.base));
  assert.deepEqual(
    labels.map((p) => Number(p.label)),
    Array.from({ length: 26 }, (_, i) => i + 1),
  );
  const phasePoints = [...plots.features, ...roads.features].flatMap(({ geometry }) =>
    geometry.coordinates[0].map(([x, y]): [number, number] => [x, y]),
  );
  assert.ok(context.entrance[0] < Math.min(...phasePoints.map((p) => p[0])));
  assert.deepEqual(context.accessRoad[0], context.entrance);
  const snapshot = structuredClone(context);
  const access = siteAccessGeometry(context);
  const gate = access.gate.geometry.coordinates.map(([x, y]) => mercator(x, y));
  const line = context.accessRoad.slice(0, 2).map(([x, y]) => mercator(x, y));
  const across = [gate[1][0] - gate[0][0], gate[1][1] - gate[0][1]];
  const along = [line[1][0] - line[0][0], line[1][1] - line[0][1]];
  assert.ok(
    Math.abs(across[0] * along[0] + across[1] * along[1]) < 0.00001,
    'gate crosses the access road',
  );
  assert.ok(
    Math.abs(Math.hypot(...across) * Math.cos((context.entrance[1] * Math.PI) / 180) - 9.144) <
      0.00001,
  );
  assert.equal(
    access.artwork.structure.features.filter(({ properties }) => properties?.height === 3.85)
      .length,
    2,
  );
  assert.ok(
    access.artwork.structure.features.some(
      ({ properties }) => properties?.base === 3.9 && properties?.height === 4.52,
    ),
  );
  assert.deepEqual(
    access.road.geometry.coordinates[0][0],
    access.road.geometry.coordinates[0].at(-1),
  );
  assert.deepEqual(context, snapshot);
  const bounds = siteContextBounds(
    [
      [73.9515, 18.4523],
      [73.953, 18.453],
    ],
    context,
  );
  for (const point of [...phasePoints, context.phaseTwo.phaseLabel, ...context.accessRoad])
    assert.ok(
      point[0] >= bounds[0][0] &&
        point[0] <= bounds[1][0] &&
        point[1] >= bounds[0][1] &&
        point[1] <= bounds[1][1],
    );
  const adjusted = getSiteContext(d, {
    longitude: 73.951,
    latitude: 18.45255,
    rotation: 8,
    span_metres: 116,
  })!;
  assert.notDeepEqual(adjusted.phaseTwo.plots, plots);
  assert.notDeepEqual(adjusted.phaseTwo.phaseLabel, context.phaseTwo.phaseLabel);
  assert.notDeepEqual(adjusted.entrance, context.entrance);
  assert.deepEqual(adjusted.accessRoad[1], adjusted.phaseTwo.westCentre);
  d.revision.id = 'another-revision';
  assert.equal(getSiteContext(d), null);
});
test('the phase junction follows both road headings into one sharp elbow', () => {
  const d = data();
  d.project.id = '8b331a75-e4ec-4758-bd6e-1425d68d8341';
  d.revision.id = 'e9fcb6a5-c761-448c-ba52-117679edb5ba';
  const context = getSiteContext(d)!;
  const [x, y] = mercator(...context.entrance);
  const point = (dx: number, dy: number) => fromMercator([x + dx, y + dy]);
  const north = point(0, 4);
  const south = point(0, -4);
  const west = point(6, 15);
  const east = point(14, 15);
  const junction = phaseRoadJunction(
    {
      ...context,
      phaseTwo: { ...context.phaseTwo, eastMouth: [north, south], eastApproach: point(-8, 0) },
    },
    [west, east],
  )!;
  const offsets = (path: number[][]) =>
    path.map(([lon, lat]) => {
      const [px, py] = mercator(lon, lat);
      return [Math.round(px - x), Math.round(py - y)];
    });
  assert.deepEqual(offsets(junction.lanes.geometry.coordinates), [
    [0, 0],
    [10, 0],
    [10, 15],
  ]);
  assert.deepEqual(offsets(junction.road.geometry.coordinates[0]), [
    [0, 4],
    [6, 4],
    [6, 15],
    [14, 15],
    [14, -4],
    [0, -4],
    [0, 4],
  ]);
});
test('project header separates a supplied phase while retaining other project names', () => {
  assert.deepEqual(projectIdentity('Crystal City — Phase 2'), {
    name: 'Crystal City',
    phase: 'Phase 2',
  });
  assert.deepEqual(projectIdentity('Crystal City Phase 2'), {
    name: 'Crystal City',
    phase: 'Phase 2',
  });
  assert.deepEqual(projectIdentity('Example Homes'), { name: 'Example Homes', phase: null });
});
test('map padding reserves a usable viewport during phone, landscape and sidebar resizing', () => {
  for (const [width, height] of [
    [320, 568],
    [440, 956],
    [568, 320],
    [900, 600],
    [1440, 900],
  ]) {
    for (const bottomInset of [210, 280, 800]) {
      const p = viewerPadding(width, height, bottomInset);
      assert.ok(width - p.left - p.right >= 99);
      assert.ok(height - p.top - p.bottom >= 119);
      assert.ok(Object.values(p).every((v) => Number.isFinite(v) && v >= 0));
    }
  }
});
test('buyer satellite uses the saved placement without changing source areas or geometry', () => {
  const d = data(),
    original = JSON.stringify(d);
  const placement = { longitude: 73.952, latitude: 18.452, rotation: 13, span_metres: 105.667 };
  const scene = createPlanScene(d, placement);
  const placed = placeLayout(crystalCityImport(), placement);
  for (const parcel of scene.plots.features) {
    const expected = placed.geometry.features.find(
      (f) => f.properties?.label === parcel.properties?.label,
    )!;
    const actual = parcel.geometry.coordinates[0];
    for (const point of actual)
      assert.ok(
        expected.geometry.coordinates[0].some(
          (p) => Math.hypot(p[0] - point[0], p[1] - point[1]) < 1e-10,
        ),
      );
    assert.ok(
      actual.every(
        (p) =>
          p[0] >= scene.bounds[0][0] &&
          p[0] <= scene.bounds[1][0] &&
          p[1] >= scene.bounds[0][1] &&
          p[1] <= scene.bounds[1][1],
      ),
    );
  }
  assert.equal(JSON.stringify(d), original);
});
test('illustrative trees stay within amenity geometry and road labels retain source text', () => {
  const layout = crystalCityImport(),
    original = JSON.stringify(layout);
  const artwork = createPlanArtwork(layout.features, (p) => p);
  assert.ok(artwork.treeCenters.length > 0 && artwork.treeCenters.length <= 64);
  const amenity = layout.features.find((f) => f.kind === 'amenity')!;
  for (const crown of artwork.trees.features)
    assert.ok(crown.geometry.coordinates[0].every((p) => insideRing([p[0], p[1]], amenity.ring)));
  for (const lane of artwork.lanes.features) {
    const road = layout.features.find((f) => f.key === lane.properties?.key)!;
    assert.ok(lane.geometry.coordinates.every((p) => insideRing([p[0], p[1]], road.ring)));
  }
  assert.deepEqual(
    artwork.labels.filter((l) => l.kind === 'road').map((l) => l.text),
    layout.features.filter((f) => f.kind === 'road').map((f) => f.label),
  );
  assert.equal(JSON.stringify(layout), original);
  assert.deepEqual(createPlanArtwork([], (p) => p).trees.features, []);
});
test('viewer boundary preserves stable plots and source areas without private review/source metadata', () => {
  const d = data();
  assert.equal(d.plots.length, 35);
  assert.equal(d.plots[0].kind, 'group');
  assert.equal(d.plots[0].sourceArea, 10000);
  assert.equal(d.plots[0].id, 'project-a-cc3-101-105');
  assert.ok(d.plots.every((p) => p.status === 'unknown'));
  assert.equal(d.project.directionsUrl, null);
  const serialized = JSON.stringify(d);
  for (const secret of [
    'private-source',
    'private-key',
    'private-preparer',
    'Private review note',
    'private-actor',
  ])
    assert.ok(!serialized.includes(secret));
});
test('nearby map coordinates are scoped to active entries in the same project', () => {
  const f = fixture();
  const place: NearbyPlace = {
    id: 'landmark',
    organisation_id: f.project.organisation_id,
    project_id: f.project.id,
    name: 'Example landmark',
    description: '',
    category: 'food',
    latitude: 18.46,
    longitude: 73.95,
    distance_value: null,
    distance_unit: null,
    distance_basis: null,
    is_active: true,
    updated_at: 'private-timestamp',
  };
  const d = buildViewerData(
    f.project,
    f.revision,
    f.plots,
    [],
    [
      place,
      { ...place, id: 'other-project', project_id: 'another' },
      { ...place, id: 'other-org', organisation_id: 'another' },
      { ...place, id: 'archived', is_active: false },
    ],
    [],
  );
  assert.equal(d.nearby.length, 1);
  assert.equal(d.nearby[0].latitude, 18.46);
  assert.equal(d.nearby[0].longitude, 73.95);
  assert.ok(!('organisation_id' in d.nearby[0]));
  assert.ok(!('updated_at' in d.nearby[0]));
});
test('viewer adapter rejects another project, mismatched plot rows and invalid or incomplete revisions', () => {
  const f = fixture();
  assert.throws(() =>
    buildViewerData({ ...f.project, id: 'other' }, f.revision, f.plots, [], [], []),
  );
  assert.throws(() =>
    buildViewerData(
      f.project,
      f.revision,
      [{ ...f.plots[0], project_id: 'other' }, ...f.plots.slice(1)],
      [],
      [],
      [],
    ),
  );
  assert.throws(() =>
    buildViewerData(f.project, { ...f.revision, status: 'needs_correction' }, f.plots, [], [], []),
  );
  assert.throws(() =>
    buildViewerData(
      f.project,
      {
        ...f.revision,
        validation_report: { ...f.revision.validation_report, errors: ['Intersection'] },
      },
      f.plots,
      [],
      [],
      [],
    ),
  );
  assert.throws(() => buildViewerData(f.project, f.revision, f.plots.slice(1), [], [], []));
});
test('preview assets exclude originals, unselected, archived, incomplete and foreign records', () => {
  const f = fixture();
  const base: ProjectFile = {
    id: 'ready',
    project_id: f.project.id,
    organisation_id: f.project.organisation_id,
    kind: 'photo',
    original_name: 'photo.jpg',
    mime_type: 'image/jpeg',
    size_bytes: 100,
    caption: 'Site photo',
    sort_order: 0,
    publish_requested: true,
    upload_status: 'ready',
    archived_at: null,
    uploaded_by: 'private-actor',
    created_at: '2026-11-11',
  };
  const files = [
    base,
    { ...base, id: 'source', kind: 'source' as const },
    { ...base, id: 'unselected', publish_requested: false },
    { ...base, id: 'pending', upload_status: 'pending' as const },
    { ...base, id: 'archive', archived_at: '2026-11-11' },
    { ...base, id: 'foreign', project_id: 'other' },
  ];
  const d = buildViewerData(f.project, f.revision, f.plots, [], [], files);
  assert.deepEqual(
    d.assets.map((a) => a.id),
    ['ready'],
  );
  assert.ok(!JSON.stringify(d.assets).includes('private-actor'));
});
test('source-area filters convert units and preserve combined plot aliases and saved IDs', () => {
  const d = data();
  const p = d.plots.find((p) => p.label === '108')!;
  assert.ok(Math.abs(areaIn(p, 'sq_m')! - 83.612736) < 1e-8);
  assert.deepEqual(
    matchingPlots(d.plots, 'plot 104', '', '', false, [], 'sq_ft').map((p) => p.label),
    ['101–105'],
  );
  assert.equal(matchingPlots(d.plots, '', '83', '84', false, [], 'sq_m').length, 23);
  assert.deepEqual(
    matchingPlots(d.plots, '', '', '', true, [p.id], 'sq_ft').map((p) => p.id),
    [p.id],
  );
  assert.equal(areaIn(p, 'sq_ft'), 900);
  assert.equal(matchingPlots(d.plots, '', '0', '900', false, [], 'sq_ft').length, 24);
  assert.equal(matchingPlots(d.plots, '', '1000', '900', false, [], 'sq_ft').length, 0);
  assert.equal(areaIn({ ...p, sourceArea: null }, 'sq_ft'), null);
  assert.equal(
    matchingPlots([{ ...p, sourceArea: null }], '', '1', '', false, [], 'sq_ft').length,
    0,
  );
});
test('availability filters compose with area, search and shortlist without changing inventory', () => {
  const plots = data().plots;
  const available = plots.find((p) => p.label === '108')!;
  const held = plots.find((p) => p.label === '109')!;
  available.status = 'available';
  held.status = 'hold';
  const original = JSON.stringify(plots);
  const match = (statuses: ('available' | 'hold' | 'unknown')[], savedOnly = false) =>
    matchingPlots(plots, '', '800', '1000', savedOnly, [held.id], 'sq_ft', statuses);
  assert.deepEqual(
    match(['available', 'hold']).map((p) => p.id),
    [available.id, held.id],
  );
  assert.deepEqual(
    match(['available', 'hold'], true).map((p) => p.id),
    [held.id],
  );
  assert.equal(
    match(['unknown']).some((p) => p.id === available.id),
    false,
  );
  assert.equal(matchingPlots(plots, '108', '', '', false, [], 'sq_ft', ['hold']).length, 0);
  assert.equal(matchingPlots(plots, '', '', '', false, [], 'sq_ft', []).length, plots.length);
  assert.equal(JSON.stringify(plots), original);
});
test('contact links preserve selected plot and safely encode project names', () => {
  const d = data(),
    p = d.plots[0],
    links = contactLinks(d, p);
  assert.equal(links.phone, 'tel:+919876543210');
  const whatsapp = new URL(links.whatsapp!);
  assert.equal(whatsapp.hostname, 'wa.me');
  assert.equal(whatsapp.pathname, '/919876543210');
  assert.equal(
    whatsapp.searchParams.get('text'),
    `Hi, I'm interested in Plot ${p.label} at Example & Homes. Could you share the details?\n\nSource: ClearSquare buyer map`,
  );
  assert.equal(
    new URL(links.email!).searchParams.get('subject'),
    `Example & Homes · Plot ${p.label}`,
  );
  assert.equal(
    new URL(contactLinks(d, null).whatsapp!).searchParams.get('text'),
    "Hi, I'm interested in Example & Homes. Could you share the available plots and pricing?\n\nSource: ClearSquare buyer map",
  );
  assert.equal(
    contactLinks({ ...d, project: { ...d.project, whatsapp_phone: '' } }, p).whatsapp,
    null,
  );
});
test('local scenes are independent of project location, translation and another project’s IDs', () => {
  const a = data('a'),
    b = data('b');
  const shifted: ViewerData = {
    ...b,
    plots: b.plots.map((p) => ({ ...p, ring: p.ring.map(([x, y]) => [x + 10000, y + 20000]) })),
    features: b.features.map((f) => ({
      ...f,
      ring: f.ring.map(([x, y]) => [x + 10000, y + 20000]),
    })),
  };
  const sceneA = createPlanScene(a),
    sceneB = createPlanScene(shifted);
  assert.equal(sceneA.plots.features.length, 35);
  sceneA.bounds.flat().forEach((n, i) => assert.ok(Math.abs(n - sceneB.bounds.flat()[i]) < 1e-12));
  assert.ok(sceneB.plots.features.every((f) => String(f.properties?.id).startsWith('b-')));
  const coords = sceneA.plots.features[0].geometry.coordinates[0];
  assert.deepEqual(coords[0], coords.at(-1));
  const winding = coords
    .slice(0, -1)
    .reduce((sum, p, i) => sum + p[0] * coords[i + 1][1] - coords[i + 1][0] * p[1], 0);
  assert.ok(winding > 0);
  assert.ok(sceneA.bounds.flat().every((n) => Math.abs(n) < 0.01));
  assert.ok(sceneA.toDisplay([0, 0])[1] > sceneA.toDisplay([0, 100])[1]);
  const up = createPlanScene({ ...a, coordinates: { ...a.coordinates, yAxis: 'up' } });
  assert.ok(up.toDisplay([0, 0])[1] < up.toDisplay([0, 100])[1]);
});

test('viewer inventory follows stable identities, excludes other tenants and colours the correct parcels', async () => {
  const { inventoryColors } = await import('../src/features/inventory/model');
  const f = fixture();
  const row = {
    plot_id: f.plots[0].plot_id,
    project_id: f.project.id,
    organisation_id: f.project.organisation_id,
    status: 'available' as const,
    version: 1,
    updated_at: '2026-11-14T11:00:00Z',
    updated_by: 'private-actor',
  };
  const built = buildViewerData(
    f.project,
    f.revision,
    f.plots,
    [],
    [],
    [],
    [row, { ...row, plot_id: f.plots[1].plot_id, organisation_id: 'other-tenant', status: 'sold' }],
  );
  assert.equal(built.plots.find((p) => p.id === row.plot_id)?.status, 'available');
  assert.equal(built.plots.find((p) => p.id === f.plots[1].plot_id)?.status, 'unknown');
  assert.equal(built.plots.find((p) => p.id === row.plot_id)?.inventoryUpdatedAt, row.updated_at);
  const scene = createPlanScene(built);
  assert.equal(
    scene.plots.features.find((p) => p.properties?.id === row.plot_id)?.properties?.inventoryColor,
    inventoryColors.available,
  );
  assert.equal(JSON.stringify(built).includes('private-actor'), false);
});

test('viewer prices preserve units and exclude foreign pricing and private actors', () => {
  const f = fixture();
  f.project.show_prices = true;
  const price = {
    plot_id: f.plots[0].plot_id,
    project_id: f.project.id,
    organisation_id: f.project.organisation_id,
    amount_paise: 123456,
    basis: 'sq_ft' as const,
    version: 1,
    updated_at: '2026-11-14T11:00:00Z',
    updated_by: 'private-price-actor',
  };
  const built = buildViewerData(
    f.project,
    f.revision,
    f.plots,
    [],
    [],
    [],
    [],
    [price, { ...price, plot_id: f.plots[1].plot_id, organisation_id: 'foreign' }],
  );
  assert.match(built.plots.find((p) => p.id === price.plot_id)!.askingPrice!, /sq ft/);
  assert.equal(
    built.plots.find((p) => p.id === f.plots[1].plot_id)!.askingPrice,
    'Price on request',
  );
  assert.equal(JSON.stringify(built).includes('private-price-actor'), false);
});

test('viewer hides supplied prices when Show prices is disabled', () => {
  const f = fixture();
  const built = buildViewerData(
    f.project,
    f.revision,
    f.plots,
    [],
    [],
    [],
    [],
    [
      {
        plot_id: f.plots[0].plot_id,
        project_id: f.project.id,
        organisation_id: f.project.organisation_id,
        amount_paise: 99999,
        basis: 'total',
        version: 1,
        updated_at: '2026-11-14T00:00:00Z',
        updated_by: 'actor',
      },
    ],
  );
  assert.equal(built.plots[0].askingPrice, 'Price on request');
  assert.equal(built.plots[0].priceUpdatedAt, null);
  assert.equal(JSON.stringify(built).includes('99999'), false);
});

test('saved availability or pricing always wins over an old sample preview link', () => {
  const original = data();
  for (const change of [
    { status: 'available' as const },
    { status: 'hold' as const },
    { inventoryUpdatedAt: '2026-11-14T12:00:00Z' },
    { priceUpdatedAt: '2026-11-14T12:00:00Z' },
  ]) {
    const saved = {
      ...original,
      plots: original.plots.map((plot, index) => (index === 0 ? { ...plot, ...change } : plot)),
    };
    assert.equal(previewInventory(saved, 'development', true), saved);
    assert.equal(previewInventory(saved, 'development', true).sampleInventory, undefined);
  }
});
test('Shree Ganesh plan area keeps the road share separate from confirmed net area', () => {
  const baseline = data();
  const project = {
    ...baseline.project,
    id: 'a43b667d-4666-43bc-9668-7953d6f709c3',
  };
  const revision = {
    ...baseline.revision,
    id: '2726fdcc-057b-4268-8370-974dfcab3937',
  };
  const context = { project, revision };
  const plot = { ...baseline.plots[0], label: '01', sourceArea: 150, sourceUnit: 'sq_m' as const };
  const next = { ...plot, label: '02', sourceArea: 100 };
  const unit = projectDisplayAreaUnit(context);

  assert.equal(areaText(plot, unit), '1.50 R');
  assert.equal(areaText(next, unit), '1.00 R');
  assert.equal(areaText({ ...plot, sourceArea: null }, unit), 'Area not supplied');
  assert.deepEqual(
    matchingPlots([plot, { ...next, id: '02' }], '', '1.2', '1.6', false, [], unit)
      .map(({ label }) => label),
    ['01'],
  );
  assert.equal(confirmedNetAreaSqFt(context, plot), 1344);
  assert.equal(confirmedNetAreaSqFt(context, next), undefined);
  assert.equal(confirmedNetAreaSqFt(context, { ...plot, sourceArea: null }), undefined);
  assert.equal(projectDisplayAreaUnit({ ...context, revision: baseline.revision }), project.area_unit);
  assert.equal(projectDisplayAreaUnit({ ...context, project: baseline.project }), baseline.project.area_unit);
});
