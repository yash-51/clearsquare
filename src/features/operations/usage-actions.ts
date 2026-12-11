'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAccess } from '@/features/auth/session';

const megabytes = z
  .string()
  .trim()
  .regex(/^\d{1,10}(\.\d{1,2})?$/)
  .transform(Number);
const snapshotInput = z.object({
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  uncached: megabytes,
  cached: megabytes,
});

export async function saveTransferSnapshot(_message: string, form: FormData) {
  const context = await requireAccess();
  if (!context.isPlatformAdmin) notFound();
  const input = snapshotInput.safeParse(Object.fromEntries(form));
  if (!input.success) return 'Enter a billing period and both usage amounts in MB.';
  const { error } = await context.supabase.rpc('save_supabase_transfer_snapshot', input.data);
  if (error)
    return 'Could not save usage. Check that the start and end dates match the billing period.';
  revalidatePath('/dashboard/map-health');
  return 'Supabase transfer snapshot saved.';
}
