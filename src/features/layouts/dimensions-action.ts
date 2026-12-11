'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { FormState } from '@/features/auth/validation';
import { requireProject } from '@/features/projects/access';
import { maxPlotDimensionsLength, plotDimensionsSchema } from './dimensions';

export async function savePlotDimensions(_previous: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({
      target_project: z.uuid(),
      target_revision: z.uuid(),
      target_plot: z.uuid(),
      expected_dimensions: z.string().max(maxPlotDimensionsLength),
      dimensions: plotDimensionsSchema,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { status: 'error', message: 'Enter the printed measurements on one line.' };

  const { target_project: project, target_revision: revision } = parsed.data;
  const { supabase } = await requireProject(project, true);
  const { error } = await supabase.rpc('save_plot_dimensions', parsed.data);
  if (error) {
    return {
      status: 'error',
      message:
        error.code === '40001'
          ? 'Another edit was saved for this plot. Reload the revision and review it before saving.'
          : 'Plot dimensions could not be saved. Try again.',
    };
  }

  revalidatePath(`/dashboard/projects/${project}/layout/${revision}`);
  revalidatePath(`/preview/projects/${project}/${revision}`);
  return { status: 'success', message: 'Dimensions saved. Open Publish to update the buyer page.' };
}
