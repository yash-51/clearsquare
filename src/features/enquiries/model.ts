import { z } from 'zod';
export const enquiryStatuses = ['new', 'contacted', 'visit_scheduled', 'closed'] as const;
export const enquiryStatusLabels = {
  new: 'New',
  contacted: 'Contacted',
  visit_scheduled: 'Visit scheduled',
  closed: 'Closed',
};
export function normalizePhone(value: string) {
  const clean = value.trim().replace(/[\s().-]/g, '');
  if (/^[6-9]\d{9}$/.test(clean)) return `+91${clean}`;
  if (/^91[6-9]\d{9}$/.test(clean)) return `+${clean}`;
  return clean;
}
export const enquiryInput = z.object({
  project_id: z.uuid(),
  revision_id: z.uuid(),
  plot_id: z
    .union([z.uuid(), z.literal('')])
    .default('')
    .transform((v) => v || null),
  name: z.string().trim().min(2, 'Enter your name.').max(120),
  phone: z
    .string()
    .transform(normalizePhone)
    .pipe(
      z
        .string()
        .regex(
          /^\+[1-9]\d{7,14}$/,
          'Enter a valid phone number, including country code outside India.',
        ),
    ),
  email: z
    .union([z.literal(''), z.string().trim().email('Enter a valid email.').max(254)])
    .default(''),
  message: z.string().trim().max(2000).default(''),
  consent: z.literal('on', { error: 'Please allow the project team to contact you.' }),
  request_key: z.uuid(),
});
export const enquiryUpdate = z.object({
  id: z.uuid(),
  project_id: z.uuid(),
  status: z.enum(enquiryStatuses),
  version: z.coerce.number().int().positive(),
  request_key: z.uuid(),
});
export type EnquiryFormState = {
  status: 'idle' | 'error' | 'success';
  message: string;
  reference?: string;
};
