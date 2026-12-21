import { z } from 'zod';

const coordinate = z
  .number()
  .int()
  .min(-2_147_483_648)
  .max(2_147_483_647)
  .optional();

export const claimSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(0).max(2_147_483_647),
  depth: z.number().min(0).max(9999.9).multipleOf(0.1).optional(),
  latitude: coordinate,
  longitude: coordinate,
  isDepleted: z.boolean(),
});

/** Schema of the depth-only form, where the depth is mandatory. */
export const claimDepthSchema = claimSchema.required({ depth: true });

export type ClaimFormValues = z.infer<typeof claimSchema>;
