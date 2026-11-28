import { NextRequest, NextResponse } from 'next/server';
import { OutreachService } from '@/services/outreach/outreach.service';
import { OutreachStatus } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const status = (searchParams.get('status') as OutreachStatus) || undefined;
    const leadId = searchParams.get('leadId') || undefined;
    const campaignId = searchParams.get('campaignId') || undefined;
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const drafts = await OutreachService.getDrafts({
      status,
      leadId,
      campaignId,
      limit,
    });

    return NextResponse.json({
      success: true,
      data: drafts,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch outreach drafts';
    console.error('GET /api/outreach error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
