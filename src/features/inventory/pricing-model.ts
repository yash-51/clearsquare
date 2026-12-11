import { z } from 'zod';
export const priceBases = ['total', 'sq_ft', 'sq_yd', 'sq_m'] as const;
export const priceBasisLabels = {
  total: 'Total plot price',
  sq_ft: 'Per sq ft',
  sq_yd: 'Per sq yd',
  sq_m: 'Per sq m',
};
export const priceChangeSchema = z.object({
  plot_id: z.uuid(),
  amount_paise: z.number().int().min(0).max(100000000000000).nullable(),
  basis: z.enum(priceBases),
  version: z.number().int().min(0).max(2147483646),
});
export const priceBatchSchema = z
  .array(priceChangeSchema)
  .min(1)
  .max(500)
  .refine((rows) => new Set(rows.map((r) => r.plot_id)).size === rows.length, 'Duplicate plot IDs');
export type PriceChange = z.infer<typeof priceChangeSchema>;
export function rupeesToPaise(value: string): number | null {
  const text = value.trim();
  if (!text) return null;
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(text))
    throw new Error('Enter rupees with at most two decimal places and no commas.');
  const [whole, fraction = ''] = text.split('.');
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (paise > 100000000000000) throw new Error('Price exceeds the supported maximum.');
  return paise;
}
export function priceText(price?: {
  amount_paise: number | null;
  basis: (typeof priceBases)[number];
}): string {
  if (price?.amount_paise == null) return 'Price on request';
  const value = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(price.amount_paise / 100);
  return price.basis === 'total' ? `${value} total` : `${value} / ${price.basis.replace('_', ' ')}`;
}
