import { z } from 'zod';
export const notificationPayload = z.object({
  from: z.string().min(3).max(320),
  to: z.array(z.string().email()).length(1),
  subject: z.string(),
  text: z.string(),
});
export type NotificationJob = {
  id: string;
  enquiry_id: string;
  project_id: string;
  organisation_id: string;
  status: 'queued' | 'sending' | 'retry' | 'accepted' | 'needs_review';
  attempts: number;
  available_at: string;
  lease_id: string | null;
  lease_until: string | null;
  first_attempt_at: string | null;
  payload: z.infer<typeof notificationPayload> | null;
  provider_id: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};
export type DeliveryResult =
  | { providerId: string; failure: null }
  | { providerId: null; failure: 'temporary' | 'configuration' | 'uncertain' };
