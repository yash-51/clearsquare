'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireProject } from '@/features/projects/access';
import type { FormState } from '@/features/auth/validation';
import { priceBatchSchema } from './pricing-model';
export async function savePrices(_previous: FormState, form: FormData): Promise<FormState> {
  const projectId = z.uuid().safeParse(form.get('project_id'));
  const requestKey = z.uuid().safeParse(form.get('request_key'));
  const raw = form.get('changes');
  if (!projectId.success || !requestKey.success || typeof raw !== 'string' || raw.length > 100000)
    return { status: 'error', message: 'Invalid price update. Reload and try again.' };
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { status: 'error', message: 'Invalid price data.' };
  }
  const changes = priceBatchSchema.safeParse(payload);
  if (!changes.success)
    return {
      status: 'error',
      message: 'Check price amounts, units, versions and duplicate plots.',
    };
  const { supabase } = await requireProject(projectId.data, true);
  const { error } = await supabase.rpc('save_plot_prices', {
    target_project: projectId.data,
    request_key: requestKey.data,
    changes: changes.data,
  });
  if (error)
    return {
      status: 'error',
      message:
        error.code === '40001'
          ? 'A price changed since this data was loaded. Reload or export a fresh CSV, review and try again.'
          : 'Prices could not be saved. Check access and plot data, then try again.',
    };
  revalidatePath(`/dashboard/projects/${projectId.data}/pricing`);
  revalidatePath('/preview/projects/[id]/[revisionId]', 'page');
  return {
    status: 'success',
    message: `Saved ${changes.data.length} price updates. Changes are recorded in history.`,
  };
}
