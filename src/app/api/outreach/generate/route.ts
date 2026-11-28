import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { OutreachService } from '@/services/outreach/outreach.service';
import { LeadService } from '@/services/leads/lead.service';
import { leadQuerySchema } from '@/lib/validators/lead';

const generateSchema = z.object({
  leadId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  templateType: z
    .enum(['after_hours_booking', 'mobile_emergency_cta', 'ai_receptionist', 'full_conversion_audit'])
    .optional(),
  senderName: z.string().optional(),
  agencyName: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = generateSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { leadId, campaignId, templateType, senderName, agencyName } = parseResult.data;

    // 1. Single lead draft generation
    if (leadId) {
      const draft = await OutreachService.generateDraft({
        leadId,
        templateType,
        userId,
        senderName,
        agencyName,
      });

      return NextResponse.json({
        success: true,
        data: draft,
      });
    }

    // 2. Batch generation for leads in a campaign
    if (campaignId) {
      const query = leadQuerySchema.parse({ campaign_id: campaignId, pageSize: 50 });
      const leadsResult = await LeadService.getLeads(userId, query);
      const targets = leadsResult.data.filter((l) => l.lead_status !== 'Disqualified');

      const generated = [];
      for (const lead of targets.slice(0, 10)) {
        try {
          const draft = await OutreachService.generateDraft({
            leadId: lead.id,
            templateType,
            userId,
            senderName,
            agencyName,
          });
          generated.push(draft);
        } catch (err) {
          console.error(`Failed to generate draft for lead ${lead.id}:`, err);
        }
      }

      return NextResponse.json({
        success: true,
        data: {
          totalGenerated: generated.length,
          drafts: generated,
        },
      });
    }

    return NextResponse.json(
      { success: false, error: 'Provide either leadId or campaignId to generate outreach drafts.' },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Draft generation failed';
    console.error('POST /api/outreach/generate error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
