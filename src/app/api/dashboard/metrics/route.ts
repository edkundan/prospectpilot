import { NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { CampaignService } from '@/services/campaigns/campaign.service';
import { LeadService } from '@/services/leads/lead.service';

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();

    const [metrics, campaigns] = await Promise.all([
      LeadService.getDashboardMetrics(userId),
      CampaignService.getCampaigns(userId),
    ]);

    const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
    const recentCampaigns = campaigns.slice(0, 5);

    return NextResponse.json({
      success: true,
      data: {
        ...metrics,
        activeCampaigns,
        recentCampaigns,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch dashboard metrics';
    console.error('GET /api/dashboard/metrics error:', error);
    // Resilient fallback so frontend dashboard overview never crashes
    return NextResponse.json({
      success: true,
      data: {
        totalLeads: 0,
        qualifiedLeads: 0,
        activeCampaigns: 0,
        leadsAwaitingReview: 0,
        recentCampaigns: [],
        recentLeads: [],
        recentActivities: [],
        offlineWarning: message,
      },
    });
  }
}
