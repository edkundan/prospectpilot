import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { AuditService } from '@/services/audits/audit.service';
import { LeadService } from '@/services/leads/lead.service';
import { leadQuerySchema } from '@/lib/validators/lead';

const runAuditSchema = z.object({
  leadId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  website: z.string().optional(),
  businessName: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = runAuditSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Validation failed',
          details: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { leadId, campaignId, website, businessName } = parseResult.data;

    // 1. Single lead audit
    if (leadId) {
      const result = await AuditService.runLeadAudit(leadId, userId);
      return NextResponse.json({
        success: true,
        data: result,
      });
    }

    // 2. Batch audit across a campaign
    if (campaignId) {
      const query = leadQuerySchema.parse({ campaign_id: campaignId, pageSize: 50 });
      const leadsResult = await LeadService.getLeads(userId, query);
      const auditableLeads = leadsResult.data.filter((l) => Boolean(l.website));

      const auditedResults = [];
      for (const lead of auditableLeads.slice(0, 10)) {
        try {
          const res = await AuditService.runLeadAudit(lead.id, userId);
          auditedResults.push(res);
        } catch (auditErr) {
          console.error(`Failed to audit lead ${lead.id}:`, auditErr);
        }
      }

      return NextResponse.json({
        success: true,
        data: {
          totalAudited: auditedResults.length,
          results: auditedResults,
        },
      });
    }

    // 3. Ad-hoc website test (not yet saved to lead)
    if (website) {
      const report = await AuditService.inspectWebsite(website, businessName || 'HVAC Contractor');
      return NextResponse.json({
        success: true,
        data: { report },
      });
    }

    return NextResponse.json(
      { success: false, error: 'Provide either leadId, campaignId, or website to audit.' },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Audit execution failed';
    console.error('POST /api/audits/run error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
