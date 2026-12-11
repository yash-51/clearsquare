import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enquiryPlotLabel,
  leadContactLinks,
  matchesEnquiry,
} from '../src/features/enquiries/dashboard-model';
import type { Enquiry } from '../src/lib/supabase/database.types';
const lead = {
  id: 'abc12345-0000-4000-8000-000000000001',
  revision_id: 'revision-old',
  plot_id: 'plot-a',
  name: 'Example Buyer',
  email: 'buyer@example.test',
  phone: '+12025550123',
} as Enquiry;
test('lead search uses exact historical plot labels, references and formatted phone numbers', () => {
  const labels = [
    { plot_id: 'plot-a', layout_revision_id: 'revision-new', label: '999' },
    { plot_id: 'plot-a', layout_revision_id: 'revision-old', label: '101–105' },
  ];
  const plot = enquiryPlotLabel(lead, labels);
  assert.equal(plot, 'Plot 101–105');
  assert.equal(matchesEnquiry(lead, plot, '999'), false);
  for (const query of [' EXAMPLE ', 'buyer@example.test', 'ABC12345', '(202) 555-0123', '101'])
    assert.equal(matchesEnquiry(lead, plot, query), true);
  assert.equal(enquiryPlotLabel({ ...lead, plot_id: null }, labels), 'Project enquiry');
  assert.equal(enquiryPlotLabel(lead, []), 'Plot from an earlier revision');
});
test('lead contact actions use validated destinations and encode the enquiry context', () => {
  const links = leadContactLinks(lead, 'Plot 107', 'Crystal City & Garden');
  assert.equal(links.phone, 'tel:+12025550123');
  const whatsapp = new URL(links.whatsapp!);
  assert.equal(whatsapp.hostname, 'wa.me');
  assert.equal(whatsapp.pathname, '/12025550123');
  assert.match(whatsapp.searchParams.get('text')!, /plot 107 at Crystal City & Garden/);
  assert.equal(
    leadContactLinks({ ...lead, phone: 'javascript:bad' }, 'Project enquiry', 'City').whatsapp,
    null,
  );
});
