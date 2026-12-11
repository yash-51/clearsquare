import { z } from 'zod';
const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === '' || v === null ? null : Number(v)),
    z.number().finite().min(min).max(max).nullable(),
  );
const common = {
  name: z.string().trim().min(2, 'Enter a name of at least 2 characters.').max(120),
  description: z.string().trim().max(1000),
};
export const amenitySchema = z.object({
  ...common,
  status: z.enum(['existing', 'under_construction', 'proposed', 'unconfirmed']),
});
export const nearbySchema = z
  .object({
    ...common,
    category: z.enum(['education', 'healthcare', 'transport', 'shopping', 'food', 'other']),
    latitude: optionalNumber(-90, 90),
    longitude: optionalNumber(-180, 180),
    distance_value: optionalNumber(0, 10000),
    distance_unit: z.enum(['km', 'm']).nullable(),
    distance_basis: z.enum(['road', 'straight_line', 'developer_estimate']).nullable(),
  })
  .refine((v) => (v.latitude === null) === (v.longitude === null), {
    message: 'Enter both coordinates or leave both blank.',
    path: ['latitude'],
  })
  .refine(
    (v) =>
      v.distance_value === null
        ? v.distance_unit === null && v.distance_basis === null
        : v.distance_unit !== null && v.distance_basis !== null,
    {
      message: 'For a distance, choose its unit and how it was measured.',
      path: ['distance_value'],
    },
  );
