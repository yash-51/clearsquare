'use server';
import { revalidatePath } from 'next/cache';
import { requireProject } from '@/features/projects/access';
import {
  availabilityBatchSchema,
  availabilityReceipt,
  type AvailabilitySaveResult,
} from './availability-editor';

export async function saveAvailabilityBatch(payload: unknown): Promise<AvailabilitySaveResult> {
  const parsed = availabilityBatchSchema.safeParse(payload);
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Choose valid plots and statuses before saving.',
      inventory: [],
    };
  const { project_id, changes } = parsed.data;
  const { supabase } = await requireProject(project_id);
  const { data, error } = await supabase.rpc('save_plot_availability_batch', {
    target_project: project_id,
    changes,
  });
  if (error || !data) {
    const latest =
      error?.code === '40001'
        ? await supabase
            .from('plot_inventory')
            .select('*')
            .eq('project_id', project_id)
            .in(
              'plot_id',
              changes.map((change) => change.plot_id),
            )
        : null;
    return {
      status: 'error',
      inventory: latest?.data ?? [],
      message:
        error?.code === '40001'
          ? 'Nothing was saved. A teammate changed one or more plots. Review the marked rows, undo those drafts and choose their new status again.'
          : error?.code === '42501'
            ? 'Nothing was saved. Check your project access and layout review before trying again.'
            : error?.code === 'PGRST202'
              ? 'Availability saving is not ready in this environment. Your choices are kept; please contact your administrator.'
              : 'The save could not be confirmed. Your changes are still here; retry the same save or reload to check the latest inventory.',
    };
  }
  revalidatePath(`/dashboard/projects/${project_id}/inventory`);
  revalidatePath('/preview/projects/[id]/[revisionId]', 'page');
  return {
    status: 'success',
    message: availabilityReceipt(changes, data),
    inventory: data,
  };
}
