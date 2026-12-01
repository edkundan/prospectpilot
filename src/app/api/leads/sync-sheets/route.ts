import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { LeadService } from '@/services/leads/lead.service';
import { GoogleSheetsService } from '@/services/integrations/google-sheets.service';

export async function POST(req: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await req.json().catch(() => ({}));

    const ids: string[] | undefined = Array.isArray(body.ids) ? body.ids : undefined;
    const webhookUrl: string | undefined =
      typeof body.webhookUrl === 'string' && body.webhookUrl.trim() ? body.webhookUrl.trim() : undefined;

    if (webhookUrl) {
      GoogleSheetsService.setWebhookUrl(webhookUrl);
    }

    const res = await LeadService.getLeads(userId, {
      page: 1,
      pageSize: 500,
      campaign_id: body.campaign_id || undefined,
      lead_status: body.lead_status || undefined,
      search: body.search || undefined,
      sortBy: 'created_at',
      sortOrder: 'desc',
    });

    let leadsToSync = res.data || [];
    if (ids && ids.length > 0) {
      const idSet = new Set(ids);
      leadsToSync = leadsToSync.filter((l) => idSet.has(l.id));
    }

    if (leadsToSync.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No matching leads found to sync.' },
        { status: 400 }
      );
    }

    const pushRes = await GoogleSheetsService.pushLeads(leadsToSync, webhookUrl);
    if (!pushRes.success) {
      return NextResponse.json(
        { success: false, error: pushRes.error || 'Failed to sync to Google Sheets' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        syncedCount: pushRes.added,
        message: `Successfully pushed ${pushRes.added} lead(s) to Google Sheets!`,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Google Sheets sync error';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
