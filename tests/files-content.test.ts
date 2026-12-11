import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fileRequestSchema,
  fileMime,
  matchesFileSignature,
  fileSelectionError,
} from '../src/features/files/validation';
import { amenitySchema, nearbySchema } from '../src/features/project-content/validation';
test('file selection validates purpose and size before reserving an upload', () => {
  const pdf = { name: 'plan.PDF', size: 1024 };
  assert.equal(fileSelectionError(pdf, 'source'), null);
  assert.equal(fileSelectionError(pdf, 'document'), null);
  assert.match(fileSelectionError(pdf, 'photo')!, /JPG, PNG or WebP/);
  assert.match(
    fileSelectionError({ name: 'layout.json', size: 100 }, 'source')!,
    /PDF, DWG or DXF/,
  );
  assert.match(fileSelectionError({ name: 'plan.pdf', size: 0 }, 'source')!, /20 MB/);
  assert.match(fileSelectionError({ name: 'plan.pdf', size: 20971521 }, 'source')!, /20 MB/);
});
test('file types and signatures reject executable content and mismatched extensions', () => {
  assert.equal(fileMime('plan.dwg', 'source'), 'application/octet-stream');
  assert.equal(fileMime('plan.svg', 'photo'), null);
  assert.equal(fileMime('plan.pdf', 'photo'), null);
  assert.equal(
    matchesFileSignature('plan.pdf', new TextEncoder().encode('<html>malicious</html>')),
    false,
  );
  assert.equal(matchesFileSignature('plan.pdf', new TextEncoder().encode('%PDF-1.7')), true);
  assert.equal(matchesFileSignature('plan.dwg', new TextEncoder().encode('AC1032')), true);
  assert.equal(
    matchesFileSignature('plan.dxf', new TextEncoder().encode('0\nSECTION\n2\nHEADER')),
    true,
  );
  assert.equal(
    matchesFileSignature('photo.png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])),
    true,
  );
  assert.equal(matchesFileSignature('photo.jpg', new Uint8Array([255, 216, 255, 224])), true);
  assert.equal(matchesFileSignature('photo.webp', new TextEncoder().encode('RIFF0000WEBP')), true);
  for (const name of ['../plan.pdf', 'folder/plan.pdf', 'bad\nplan.pdf'])
    assert.equal(
      fileRequestSchema.safeParse({
        projectId: '20000000-0000-4000-8000-000000000001',
        name,
        kind: 'source',
        size: 1,
      }).success,
      false,
    );
  assert.equal(
    fileRequestSchema.safeParse({
      projectId: '20000000-0000-4000-8000-000000000001',
      name: 'plan.pdf',
      kind: 'source',
      size: 20971521,
    }).success,
    false,
  );
});
test('amenity status and nearby distance basis are explicit, including zero distances', () => {
  assert.equal(
    amenitySchema.safeParse({ name: 'Park', description: '', status: 'proposed' }).success,
    true,
  );
  assert.equal(
    amenitySchema.safeParse({ name: 'Park', description: '', status: 'complete' }).success,
    false,
  );
  const place = {
    name: 'School',
    description: '',
    category: 'education',
    latitude: '',
    longitude: '',
    distance_value: '',
    distance_unit: null,
    distance_basis: null,
  };
  assert.equal(nearbySchema.safeParse(place).success, true);
  assert.equal(nearbySchema.safeParse({ ...place, distance_value: 0 }).success, false);
  assert.equal(
    nearbySchema.safeParse({
      ...place,
      distance_value: 0,
      distance_unit: 'm',
      distance_basis: 'straight_line',
    }).success,
    true,
  );
});
