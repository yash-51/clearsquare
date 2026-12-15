import { z } from 'zod';

const phone = z
  .string()
  .trim()
  .max(25)
  .refine(
    (value) => value === '' || /^\+?[0-9 ()-]{7,25}$/.test(value),
    'Enter a phone number with country code.',
  );
const coordinate = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === '' || value === null ? null : Number(value)),
    z.number().finite().min(min).max(max).nullable(),
  );
export const projectSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a project name of at least 2 characters.').max(160),
    description: z.string().trim().max(4000),
    location_label: z.string().trim().max(200),
    entrance_latitude: coordinate(-90, 90),
    entrance_longitude: coordinate(-180, 180),
    contact_name: z.string().trim().max(120),
    contact_phone: phone,
    contact_email: z
      .string()
      .trim()
      .max(254)
      .refine(
        (value) => value === '' || z.email().safeParse(value).success,
        'Enter a valid email address.',
      )
      .transform((value) => value.toLowerCase()),
    whatsapp_phone: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || /^\+?[0-9]{7,15}$/.test(value),
        'Use country code and digits only for WhatsApp.',
      ),
    highlights: z.string().trim().max(2000),
    accent_color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a six-digit hex colour.'),
    area_unit: z.enum(['sq_ft', 'sq_yd', 'sq_m']),
    show_prices: z.boolean(),
    buyer_show_status: z.boolean().default(true),
    buyer_show_enquiries: z.boolean().default(true),
    perspective_enabled: z.boolean(),
  })
  .refine((value) => (value.entrance_latitude === null) === (value.entrance_longitude === null), {
    message: 'Enter both entrance coordinates, or leave both blank.',
    path: ['entrance_latitude'],
  });

export type ProjectContent = z.infer<typeof projectSchema>;
export function parseProjectForm(form: FormData) {
  return projectSchema.safeParse({
    ...Object.fromEntries(form),
    show_prices: form.get('show_prices') === 'on',
    buyer_show_status: form.get('buyer_show_status') === 'on',
    buyer_show_enquiries: form.get('buyer_show_enquiries') === 'on',
    perspective_enabled: form.get('perspective_enabled') === 'on',
  });
}
