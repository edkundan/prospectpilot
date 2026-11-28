import { NextResponse } from 'next/server';
import { AuditService } from '@/services/audits/audit.service';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leadId = searchParams.get('leadId');
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    let audits;
    if (leadId) {
      audits = await AuditService.getAuditsForLead(leadId);
    } else {
      audits = await AuditService.getRecentAudits(limit);
    }

    return NextResponse.json({
      success: true,
      data: audits,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch audits';
    console.error('GET /api/audits error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
