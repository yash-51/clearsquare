import { z } from 'zod';

export const buyerAnalyticsEvent = z.discriminatedUnion('step', [
  z.strictObject({ step: z.literal('map_viewed'), edition: z.uuid(), visit: z.uuid() }),
  z.strictObject({ step: z.literal('plot_opened'), edition: z.uuid(), visit: z.uuid() }),
  z.strictObject({ step: z.literal('enquiry_opened'), edition: z.uuid(), visit: z.uuid() }),
  z.strictObject({ step: z.literal('whatsapp_opened'), edition: z.uuid(), visit: z.uuid() }),
  z.strictObject({
    step: z.literal('enquiry_saved'),
    edition: z.uuid(),
    visit: z.uuid(),
    reference: z.uuid(),
  }),
]);

export type BuyerAnalyticsStep = z.infer<typeof buyerAnalyticsEvent>['step'];

export type BuyerAnalyticsSummary = {
  visits: number;
  opened_plot: number;
  opened_enquiry: number;
  opened_whatsapp?: number;
  saved_enquiry: number;
  total_enquiries: number;
};

export type ProductAnalyticsSummary = {
  buyer: BuyerAnalyticsSummary;
  workspace: {
    projects: number;
    prepared_layout: number;
    published: number;
    availability_changes: number;
    followed_up: number;
  };
};
