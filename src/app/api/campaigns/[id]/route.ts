import { NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { updateCampaignSchema } from '@/lib/validators/campaign';
import { CampaignService } from '@/services/campaigns/campaign.service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getAuthenticatedUserId();
    const campaign = await CampaignService.getCampaignById(id, userId);

    if (!campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: campaign,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch campaign';
    console.error('GET /api/campaigns/[id] error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = updateCampaignSchema.safeParse(body);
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

    const updated = await CampaignService.updateCampaign(id, userId, parseResult.data);

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Campaign updated successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update campaign';
    console.error('PATCH /api/campaigns/[id] error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getAuthenticatedUserId();

    await CampaignService.deleteCampaign(id, userId);

    return NextResponse.json({
      success: true,
      message: 'Campaign deleted successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete campaign';
    console.error('DELETE /api/campaigns/[id] error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
