import { z } from 'zod';

export const emailSchema = z.string().trim().email('Enter a valid email address.').max(254);
export const loginSchema = z.object({
  email: emailSchema,
  // Do not trim passwords or impose new password rules on existing credentials.
  password: z.string().min(1, 'Enter your password.').max(256),
});
export const passwordSchema = z
  .object({
    password: z.string().min(12, 'Use at least 12 characters.').max(256),
    confirmation: z.string(),
  })
  .refine((value) => value.password === value.confirmation, {
    message: 'The passwords do not match.',
    path: ['confirmation'],
  });

export type FormState = { status: 'idle' | 'error' | 'success'; message: string };
export const INITIAL_FORM_STATE: FormState = { status: 'idle', message: '' };

export function isAuthServiceUnavailable(error: { name: string; status?: number } | null): boolean {
  return Boolean(error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500));
}

export const emailSessionSchema = z.object({
  access_token: z.string().min(20).max(16384),
  refresh_token: z.string().min(10).max(1024),
  type: z.enum(['invite', 'recovery']),
});

export function parseEmailSession(fragment: string) {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const parsed = emailSessionSchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : null;
}

/** Restrict post-auth navigation to known application paths, never arbitrary URLs. */
export function safeAuthDestination(value: string | null | undefined): string {
  if (value === '/reset-password') return value;
  if (value === '/dashboard/projects' || value === '/dashboard/team') return value;
  return '/dashboard/projects';
}
