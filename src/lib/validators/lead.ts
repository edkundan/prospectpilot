import { z } from 'zod';

export const LeadStatusEnum = z.enum([
  'New',
  'Analyzing',
  'Qualified',
  'Contacted',
  'Interested',
  'Not Interested',
  'Converted',
  'Disqualified',
]);

export const WebsiteStatusEnum = z.enum(['live', 'down', 'invalid', 'unknown']);
export const LeadPriorityEnum = z.enum(['1st', '2nd', '3rd']);

export const createLeadSchema = z.object({
  business_name: z
    .string()
    .min(2, { message: 'Business name must be at least 2 characters.' })
    .max(200, { message: 'Business name cannot exceed 200 characters.' }),
  website: z.string().optional().nullable(),
  campaign_id: z.string().uuid().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email({ message: 'Invalid email address format' }).optional().nullable().or(z.literal('')),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  country: z.string().default('United States'),
  category: z.string().default('HVAC Contractors'),
  source: z.string().default('manual'),
  website_status: WebsiteStatusEnum.default('unknown'),
  lead_score: z.coerce.number().int().min(0).max(100).default(0),
  lead_status: LeadStatusEnum.default('New'),
  priority: LeadPriorityEnum.optional().nullable(),
  owner_name: z.string().max(150).optional().nullable(),
  remark: z.string().max(1000).optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const updateLeadSchema = createLeadSchema.partial();

export const leadQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(5000).default(10),
  search: z.string().optional(),
  campaign_id: z.string().optional(),
  lead_status: LeadStatusEnum.optional(),
  min_score: z.coerce.number().min(0).max(100).optional(),
  sortBy: z.enum(['created_at', 'lead_score', 'business_name']).default('created_at'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type LeadQueryParams = z.infer<typeof leadQuerySchema>;
