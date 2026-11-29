import { z } from 'zod';

export const closeSessionSchema = z.object({
  decays: z.record(z.string(), z.number().min(0)),
  enhancers: z.record(z.string(), z.number().int().min(0)),
  produced: z.record(z.string(), z.number().int().min(0)),
});
export type CloseSessionValues = z.infer<typeof closeSessionSchema>;

