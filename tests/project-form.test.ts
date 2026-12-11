import test from 'node:test';
import assert from 'node:assert/strict';
import { projectSchema, parseProjectForm } from '../src/features/projects/validation';
const valid = {
  name: 'Sample project',
  description: '',
  location_label: '',
  entrance_latitude: '',
  entrance_longitude: '',
  contact_name: '',
  contact_phone: '',
  contact_email: '',
  whatsapp_phone: '',
  highlights: '',
  accent_color: '#255e4c',
  area_unit: 'sq_ft',
  show_prices: false,
  perspective_enabled: true,
};
test('project drafts allow incomplete content but validate paired coordinates and safe settings', () => {
  assert.equal(projectSchema.safeParse(valid).success, true);
  for (const override of [
    { name: ' ' },
    { entrance_latitude: 18 },
    { entrance_latitude: NaN },
    { area_unit: 'acre' },
    { accent_color: 'red;' },
    { contact_email: 'invalid' },
    { whatsapp_phone: 'https://spam.test' },
  ])
    assert.equal(projectSchema.safeParse({ ...valid, ...override }).success, false);
  assert.equal(
    projectSchema.safeParse({ ...valid, entrance_latitude: 0, entrance_longitude: 0 }).success,
    true,
  );
});
test('form parsing handles unchecked boxes and ignores forged role and project state', () => {
  const form = new FormData();
  for (const [key, value] of Object.entries(valid))
    if (typeof value === 'string') form.set(key, value);
  form.set('role', 'admin');
  form.set('status', 'published');
  form.set('perspective_enabled', 'on');
  const parsed = parseProjectForm(form);
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.show_prices, false);
    assert.equal(parsed.data.perspective_enabled, true);
    assert.equal('role' in parsed.data, false);
    assert.equal('status' in parsed.data, false);
  }
});
