import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { CampaignService } from '@/services/campaigns/campaign.service';
import { DiscoveryService } from '@/services/discovery/discovery.service';

const discoveryRunSchema = z.object({
  campaignId: z.string().uuid(),
  country: z.string().default('United States'),
  state: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  businessCategory: z.string().default('HVAC Contractors'),
  targetCount: z.coerce.number().int().min(1).max(500).default(25),
  minimumScore: z.coerce.number().int().min(0).max(100).default(50),
  providerId: z.string().default('authorized_api'),
});

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = discoveryRunSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Validation failed',
          issues: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { campaignId, providerId, ...criteria } = parseResult.data;

    // Verify campaign exists
    const campaign = await CampaignService.getCampaignById(campaignId, userId);
    if (!campaign) {
      return NextResponse.json(
        { success: false, error: 'Target campaign not found' },
        { status: 404 }
      );
    }

    const job =
      providerId === 'local_system'
        ? await DiscoveryService.startDiscoveryAsync(
            userId,
            { campaignId, ...criteria },
            providerId
          )
        : await DiscoveryService.runDiscovery(
            userId,
            { campaignId, ...criteria },
            providerId
          );

    return NextResponse.json({
      success: true,
      data: job,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Discovery initialization failed';
    console.error('POST /api/discovery/run error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
