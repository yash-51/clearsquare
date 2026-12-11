import type { Enquiry } from '@/lib/supabase/database.types';

export type EnquiryPlotLabel = { plot_id: string; label: string; layout_revision_id: string };
export function enquiryPlotLabel(
  lead: Pick<Enquiry, 'plot_id' | 'revision_id'>,
  labels: EnquiryPlotLabel[],
) {
  if (!lead.plot_id) return 'Project enquiry';
  const plot = labels.find(
    (p) => p.plot_id === lead.plot_id && p.layout_revision_id === lead.revision_id,
  );
  return plot ? `Plot ${plot.label}` : 'Plot from an earlier revision';
}
export function matchesEnquiry(lead: Enquiry, plotLabel: string, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const text =
    `${lead.name} ${lead.phone} ${lead.email} ${plotLabel} ${lead.id.slice(0, 8)}`.toLowerCase();
  const digits = q.replace(/[\s()+.-]/g, '');
  return (
    text.includes(q) || (/^\d{4,}$/.test(digits) && lead.phone.replace(/\D/g, '').includes(digits))
  );
}
export function leadContactLinks(lead: Enquiry, plotLabel: string, projectName: string) {
  // Only validated phone numbers can become an external contact destination.
  const phone = /^\+[1-9]\d{7,14}$/.test(lead.phone) ? lead.phone : null;
  const message = `Hello ${lead.name}, following up on your enquiry about ${plotLabel.toLowerCase()} at ${projectName}.`;
  return {
    phone: phone ? `tel:${phone}` : null,
    whatsapp: phone ? `https://wa.me/${phone.slice(1)}?text=${encodeURIComponent(message)}` : null,
    email: lead.email ? `mailto:${encodeURIComponent(lead.email)}` : null,
  };
}
