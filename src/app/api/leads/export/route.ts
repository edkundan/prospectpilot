import { NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { LeadService } from '@/services/leads/lead.service';
import { generateExcelBuffer, generateCsvBuffer } from '@/lib/utils/excel-export';
import { LeadStatus } from '@/types';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get('campaign_id') || undefined;
    const rawStatus = searchParams.get('lead_status');
    const leadStatus = rawStatus ? (rawStatus as LeadStatus) : undefined;
    const search = searchParams.get('search') || undefined;
    const startDate = searchParams.get('startDate'); // YYYY-MM-DD
    const endDate = searchParams.get('endDate');     // YYYY-MM-DD
    const format = (searchParams.get('format') || 'xlsx').toLowerCase();

    const userId = await getAuthenticatedUserId();

    // Fetch up to 5000 leads for export
    const result = await LeadService.getLeads(userId, {
      page: 1,
      pageSize: 5000,
      campaign_id: campaignId,
      lead_status: leadStatus,
      search,
      sortBy: 'created_at',
      sortOrder: 'desc',
    });

    let leads = result.data;

    // Filter date-wise if dates provided
    if (startDate) {
      const start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
      leads = leads.filter((l) => new Date(l.created_at) >= start);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      leads = leads.filter((l) => new Date(l.created_at) <= end);
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const fileBase = `prospectpilot-leads-${todayStr}`;

    if (format === 'csv') {
      const buffer = generateCsvBuffer(leads);
      return new NextResponse(buffer as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${fileBase}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // Default: Excel .xlsx
    const buffer = generateExcelBuffer(leads);
    return new NextResponse(buffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${fileBase}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: unknown) {
    console.error('Error generating leads export:', error);
    const msg = error instanceof Error ? error.message : 'Export failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
