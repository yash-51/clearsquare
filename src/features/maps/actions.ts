'use server';

import { requireAccess } from '@/features/auth/session';
import type { FormState } from '@/features/auth/validation';
import { googleConnectionFeedback } from './google-feedback';
import { getGoogleMapsClient } from './server';

export async function checkGoogleConnection(_previous: FormState): Promise<FormState> {
  const context = await requireAccess();
  if (!context.isPlatformAdmin) {
    return { status: 'error', message: 'Only a platform admin can check the map connection.' };
  }
  const client = getGoogleMapsClient();
  if (!client) {
    return {
      status: 'error',
      message: 'Add the server-only Google Map Tiles key to .env.local and restart the app first.',
    };
  }
  try {
    const session = await client.getSession();
    return {
      status: 'success',
      message: `Google satellite session ready until ${new Date(session.expiresAt).toISOString()}. Site imagery and layout alignment still need verification.`,
    };
  } catch (error) {
    return { status: 'error', message: googleConnectionFeedback(error) };
  }
}
