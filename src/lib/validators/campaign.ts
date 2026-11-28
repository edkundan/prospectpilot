import { z } from 'zod';

export const CampaignStatusEnum = z.enum(['draft', 'active', 'paused', 'completed']);

export const createCampaignSchema = z.object({
  name: z
    .string()
    .min(2, { message: 'Campaign name must be at least 2 characters.' })
    .max(100, { message: 'Campaign name cannot exceed 100 characters.' }),
  country: z.string().default('United States'),
  state: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  business_category: z.string().min(2).default('HVAC Contractors'),
  target_leads: z
    .coerce
    .number()
    .int()
    .min(1, { message: 'Target lead count must be at least 1.' })
    .max(10000, { message: 'Target lead count cannot exceed 10,000.' })
    .default(100),
  minimum_score: z
    .coerce
    .number()
    .int()
    .min(0, { message: 'Minimum score must be at least 0.' })
    .max(100, { message: 'Minimum score cannot exceed 100.' })
    .default(50),
  status: CampaignStatusEnum.default('active'),
});

export const updateCampaignSchema = createCampaignSchema.partial();

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
