import test from 'node:test';
import assert from 'node:assert/strict';
import { enquiryInput, normalizePhone } from '../src/features/enquiries/model';
const id = '00000000-0000-4000-8000-000000000001';
const input = {
  project_id: id,
  revision_id: id,
  name: 'Buyer Name',
  phone: '98765 43210',
  consent: 'on',
  request_key: id,
};
test('enquiry input normalises Indian numbers and preserves international country codes', () => {
  assert.equal(enquiryInput.parse(input).phone, '+919876543210');
  assert.equal(normalizePhone('91 98765 43210'), '+919876543210');
  assert.equal(normalizePhone('+1 (202) 555-0123'), '+12025550123');
  assert.equal(enquiryInput.parse(input).plot_id, null);
  assert.equal(enquiryInput.parse(input).email, '');
  assert.equal(enquiryInput.parse(input).message, '');
  assert.equal(enquiryInput.parse({ ...input, plot_id: id }).plot_id, id);
});
test('enquiry input requires contact permission, valid identifiers and bounded contact fields', () => {
  for (const change of [
    { consent: '' },
    { name: ' ' },
    { phone: '123' },
    { email: 'invalid' },
    { message: 'x'.repeat(2001) },
    { project_id: 'other' },
    { request_key: '' },
  ])
    assert.equal(enquiryInput.safeParse({ ...input, ...change }).success, false);
});
