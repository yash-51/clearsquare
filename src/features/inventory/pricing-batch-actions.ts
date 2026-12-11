'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import { priceBatchSchema } from './pricing-model';
import type { PlotPrice } from '@/lib/supabase/database.types';

export type PricingSaveResult = {
  status: 'success' | 'error';
  message: string;
  prices: PlotPrice[];
};
const schema = z.object({ project_id: z.uuid(), request_key: z.uuid(), changes: priceBatchSchema });
export async function savePricingBatch(payload: unknown): Promise<PricingSaveResult> {
  const parsed = schema.safeParse(payload);
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Check the amounts, price units and selected plots.',
      prices: [],
    };
  const { project_id, request_key, changes } = parsed.data;
  const { supabase } = await requireProject(project_id, true);
  const { error } = await supabase.rpc('save_plot_prices', {
    target_project: project_id,
    request_key,
    changes,
  });
  if (error && error.code !== '40001')
    return {
      status: 'error',
      message:
        'The save could not be confirmed. Your choices are kept. Retry or reload to check the latest prices.',
      prices: [],
    };
  const latest = await supabase
    .from('plot_prices')
    .select('*')
    .eq('project_id', project_id)
    .in(
      'plot_id',
      changes.map((change) => change.plot_id),
    );
  if (error)
    return {
      status: 'error',
      message:
        'Nothing was saved. Prices changed since you opened them. Undo the marked drafts, review the latest prices and try again.',
      prices: latest.data ?? [],
    };
  revalidatePath(`/dashboard/projects/${project_id}/pricing`);
  revalidatePath('/preview/projects/[id]/[revisionId]', 'page');
  if (latest.error)
    return {
      status: 'error',
      message:
        'The save was accepted, but the latest prices could not be loaded. Keep your choices and retry this save to confirm them.',
      prices: [],
    };
  const newer = latest.data.some((row) => {
    const change = changes.find((item) => item.plot_id === row.plot_id);
    return (
      change &&
      (row.version > change.version + 1 ||
        row.amount_paise !== change.amount_paise ||
        row.basis !== change.basis)
    );
  });
  return {
    status: 'success',
    prices: latest.data,
    message: newer
      ? 'Save confirmed. Your team has since updated some prices. The latest values are shown; newer changes were preserved.'
      : `Saved ${changes.length} ${changes.length === 1 ? 'price' : 'prices'}. Changes are recorded in history.`,
  };
}
