import { NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { createCampaignSchema } from '@/lib/validators/campaign';
import { CampaignService } from '@/services/campaigns/campaign.service';

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    const campaigns = await CampaignService.getCampaigns(userId);

    return NextResponse.json({
      success: true,
      data: campaigns,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch campaigns';
    console.error('GET /api/campaigns error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = createCampaignSchema.safeParse(body);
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

    const campaign = await CampaignService.createCampaign(userId, parseResult.data);

    return NextResponse.json(
      {
        success: true,
        data: campaign,
        message: 'Campaign created successfully',
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create campaign';
    console.error('POST /api/campaigns error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
