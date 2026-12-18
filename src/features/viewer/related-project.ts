import { z } from 'zod';

export const relatedBuyerProjectSchema = z.object({
  publicId: z.uuid(),
  name: z.string(),
  location: z.string(),
  developerName: z.string(),
  photoId: z.uuid().nullable(),
});

export type RelatedBuyerProject = z.infer<typeof relatedBuyerProjectSchema>;
