import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { AnalyticsService } from '@/services/analytics/analytics.service';

export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    const searchParams = request.nextUrl.searchParams;
    const campaignId = searchParams.get('campaignId') || undefined;

    const data = await AnalyticsService.getAnalytics(userId, campaignId);

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch analytics';
    console.error('GET /api/analytics error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
