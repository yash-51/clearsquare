'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { requireAccess } from '@/features/auth/session';
import { runDueBuyerChecks } from './buyer-monitor';

export async function refreshBuyerChecks() {
  const access = await requireAccess();
  if (!access.isPlatformAdmin) notFound();
  try {
    const { checked, writeErrors } = await runDueBuyerChecks();
    revalidatePath('/dashboard/operations');
    if (writeErrors) return `Recorded ${checked} checks. Could not record ${writeErrors}.`;
    return checked ? `Recorded ${checked} buyer checks.` : 'No buyer links are due for a check.';
  } catch {
    return 'Buyer checks are unavailable. Check the worker configuration and database migration.';
  }
}
