import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { isResilientFallbackError } from '@/lib/supabase/resilience';
import { LocalStore } from '@/lib/storage/local-store';
import { LeadService } from '@/services/leads/lead.service';
import {
  OutreachDraft,
  OutreachStatus,
  OutreachTemplateType,
  Lead,
  WebsiteAuditReport,
} from '@/types';

const getMemoryDrafts = (): OutreachDraft[] => LocalStore.getData().outreachDrafts;

export interface GenerateDraftOptions {
  leadId: string;
  templateType?: OutreachTemplateType;
  userId?: string;
  senderName?: string;
  agencyName?: string;
}

export interface UpdateDraftInput {
  subject?: string;
  body?: string;
  status?: OutreachStatus;
  human_reviewer_notes?: string;
}

export class OutreachService {
  /**
   * Generates a high-converting, personalized cold outreach draft based on audit findings.
   */
  static async generateDraft(options: GenerateDraftOptions): Promise<OutreachDraft> {
    const { leadId, userId, senderName = 'Alex', agencyName = 'Apex Growth Digital' } = options;

    let lead: Lead | null = null;
    let auditReport: WebsiteAuditReport | null = null;

    if (isSupabaseServerConfigured()) {
      try {
        const supabase = await createClient();
        const { data: leadData } = await supabase
          .from('leads')
          .select('*, campaign:campaigns(id, name)')
          .eq('id', leadId)
          .single();

        if (leadData) {
          lead = leadData as unknown as Lead;
        }

        const { data: auditData } = await supabase
          .from('lead_audits')
          .select('*')
          .eq('lead_id', leadId)
          .order('created_at', { ascending: false })
          .limit(1);

        if (auditData && auditData.length > 0) {
          auditReport = auditData[0].audit_results as unknown as WebsiteAuditReport;
        }
      } catch (err) {
        if (!isResilientFallbackError(err)) console.error('Supabase lookup error:', err);
      }
    }

    // Fallback lead lookup via LeadService if Supabase query returned null
    if (!lead) {
      lead = await LeadService.getLeadById(leadId, userId || '');
    }

    if (!lead) {
      lead = {
        id: leadId,
        user_id: userId || '00000000-0000-0000-0000-000000000001',
        campaign_id: null,
        business_name: 'Apex Heating & Air',
        website: 'https://apexheatingair.com',
        normalized_domain: 'apexheatingair.com',
        phone: '(555) 234-5678',
        email: 'service@apexheatingair.com',
        address: '100 Main St',
        city: 'Dallas',
        state: 'TX',
        country: 'United States',
        category: 'HVAC Contractors',
        source: 'manual',
        website_status: 'live',
        lead_score: 75,
        lead_status: 'Qualified',
        notes: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }

    const businessName = lead.business_name;
    const city = lead.city || 'your area';
    const state = lead.state || '';
    const website = lead.website || 'your website';
    const locationStr = city ? `${city}${state ? `, ${state}` : ''}` : 'your service area';

    // Auto-select template type based on audit findings if not explicitly specified
    let selectedType: OutreachTemplateType = options.templateType || 'full_conversion_audit';
    if (!options.templateType && auditReport) {
      if (!auditReport.hasOnlineBooking) {
        selectedType = 'after_hours_booking';
      } else if (!auditReport.hasClickToCall) {
        selectedType = 'mobile_emergency_cta';
      } else if (!auditReport.hasChatWidget) {
        selectedType = 'ai_receptionist';
      } else {
        selectedType = 'full_conversion_audit';
      }
    }

    let subject = '';
    let body = '';
    let auditSummary = '';

    const tags: Record<string, string> = {
      business_name: businessName,
      city: city,
      website: website,
      email: lead.email || '',
      sender_name: senderName,
      agency_name: agencyName,
    };

    switch (selectedType) {
      case 'after_hours_booking':
        subject = `Quick question regarding after-hours booking for ${businessName}`;
        auditSummary = 'No online booking / scheduling mechanism detected. Homeowners searching after 6 PM cannot book directly.';
        body = `Hi ${businessName} Team,

I came across your site (${website}) while researching top HVAC contractors serving ${locationStr}.

I noticed your website currently relies on direct phone calls and a general contact form, but does not offer an instant online dispatch scheduler.

In ${city}, over 40% of residential heating and AC emergency searches occur between 6:00 PM and 10:00 PM when phones typically go to voicemail. Homeowners with an AC breakdown in peak weather rarely leave a message—they immediately bounce to whoever lets them reserve a morning diagnostic slot online.

We helped a regional HVAC contractor implement an automated after-hours booking funnel and they captured 23 additional service calls in their first 30 days without technician overtime.

Would you be open to a 2-minute video walkthrough showing how this would look on ${businessName}'s site?

Best regards,

${senderName}
${agencyName}`;
        break;

      case 'mobile_emergency_cta':
        subject = `Mobile conversion check on ${website}`;
        auditSummary = 'Missing 1-tap mobile click-to-call. Difficult for smartphone visitors to immediately dial during emergency outages.';
        body = `Hi ${businessName} Team,

I was reviewing your website on my phone today and wanted to pass along a quick observation.

Over 68% of urgent HVAC service searches in ${locationStr} happen on smartphones. When someone's furnace stops in winter or the AC goes down in summer, they need a prominent, sticky 1-tap "Tap to Call Dispatch" button.

On ${website}, the phone number isn't configured as a persistent 1-tap mobile link, which creates friction and causes high mobile bounce rates to competitors on Google.

We specialize in high-conversion mobile funnels for HVAC contractors that turn smartphone visitors into booked diagnostic appointments.

Open to seeing a quick screenshot breakdown of how to fix this for ${businessName}?

Best regards,

${senderName}
${agencyName}`;
        break;

      case 'ai_receptionist':
        subject = `24/7 HVAC lead capture for ${businessName}`;
        auditSummary = 'No automated webchat or after-hours assistant detected. Visitors who do not call immediately are lost.';
        body = `Hi ${businessName} Team,

Quick note—I was looking at ${website} and noticed you don't have an automated after-hours receptionist on your site.

When homeowners in ${locationStr} are shopping for system replacements ($8,000–$14,000 jobs) on evenings or weekends, they often want answers about financing, estimates, or turnaround times before committing to a call.

Our AI HVAC receptionist interacts with homeowners in real time, answers common questions about your service area in ${city}, collects their equipment details, and books diagnostic appointments straight into your dispatch calendar 24/7.

Would you be interested in seeing a quick 60-second preview of how it answers questions for ${businessName}?

Best regards,

${senderName}
${agencyName}`;
        break;

      case 'full_conversion_audit':
      default:
        subject = `Website conversion audit for ${businessName} (${locationStr})`;
        auditSummary = auditReport
          ? `Opportunity Score ${auditReport.opportunityScore}/100. ${auditReport.findings.filter((f) => !f.passed).length} conversion bottlenecks detected.`
          : 'Full digital funnel review: online scheduling, mobile response, and emergency guarantees.';
        body = `Hi ${businessName} Team,

I recently completed a complimentary digital conversion audit on ${website}.

You have a solid brand reputation in ${locationStr}, but your website is currently leaking service calls due to a few missing conversion elements:

1. No 24/7 instant booking scheduler (homeowners after 6 PM bounce to competitors)
2. Missing sticky 1-tap mobile emergency dispatch dialer
3. Prominent replacement financing options ($0 down / low monthly) are not highlighted on the homepage

Fixing these three gaps typically lifts inbound HVAC replacement consultations by 25–35% without spending an extra dollar on Google Ads.

I prepared a brief breakdown with specific recommendations tailored for ${businessName}. Mind if I send the PDF over?

Best regards,

${senderName}
${agencyName}`;
        break;
    }

    const draft: OutreachDraft = {
      id: crypto.randomUUID(),
      lead_id: lead.id,
      user_id: userId || lead.user_id,
      campaign_id: lead.campaign_id,
      template_type: selectedType,
      subject,
      body,
      status: 'draft',
      human_reviewer_notes: null,
      audit_opportunity_summary: auditSummary,
      personalization_tags: tags,
      recipient_email: lead.email || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      lead: {
        id: lead.id,
        business_name: lead.business_name,
        website: lead.website,
        city: lead.city,
        state: lead.state,
        phone: lead.phone,
        email: lead.email || null,
        lead_score: lead.lead_score,
        lead_status: lead.lead_status,
      },
    };

    if (isSupabaseServerConfigured()) {
      try {
        const supabase = await createClient();
        const { data, error } = await supabase
          .from('outreach_drafts')
          .insert({
            id: draft.id,
            lead_id: draft.lead_id,
            user_id: draft.user_id,
            campaign_id: draft.campaign_id,
            template_type: draft.template_type,
            subject: draft.subject,
            body: draft.body,
            status: draft.status,
            audit_opportunity_summary: draft.audit_opportunity_summary,
            personalization_tags: draft.personalization_tags,
          })
          .select()
          .single();

        if (error) {
          if (!isResilientFallbackError(error)) {
            console.error('Failed to save outreach draft to Supabase:', error);
          }
          getMemoryDrafts().unshift(draft);
          LocalStore.save();
        } else if (data) {
          draft.id = data.id;
        }

        // Log activity
        await supabase.from('lead_activities').insert({
          lead_id: lead.id,
          user_id: userId || null,
          activity_type: 'outreach_draft_generated',
          description: `Personalized outreach draft created (${selectedType}): "${subject}"`,
          metadata: {
            template_type: selectedType,
            status: 'draft',
          },
        });
      } catch {
        getMemoryDrafts().unshift(draft);
        LocalStore.save();
      }
    } else {
      getMemoryDrafts().unshift(draft);
      LocalStore.save();
    }

    return draft;
  }

  /**
   * Retrieves outreach drafts with filtering and joined lead info.
   */
  static async getDrafts(params: {
    status?: OutreachStatus;
    leadId?: string;
    campaignId?: string;
    limit?: number;
  }): Promise<OutreachDraft[]> {
    const { status, leadId, campaignId, limit = 50 } = params;

    const memoryFiltered = () => {
      let result = [...getMemoryDrafts()];
      if (status) result = result.filter((d) => d.status === status);
      if (leadId) result = result.filter((d) => d.lead_id === leadId);
      if (campaignId) result = result.filter((d) => d.campaign_id === campaignId);
      return result.slice(0, limit);
    };

    if (!isSupabaseServerConfigured()) {
      return memoryFiltered();
    }

    try {
      const supabase = await createClient();
      let query = supabase
        .from('outreach_drafts')
        .select(`
          *,
          lead:leads (
            id,
            business_name,
            website,
            city,
            state,
            phone,
            lead_score,
            lead_status
          )
        `)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (status) query = query.eq('status', status);
      if (leadId) query = query.eq('lead_id', leadId);
      if (campaignId) query = query.eq('campaign_id', campaignId);

      const { data, error } = await query;
      if (error) {
        if (isResilientFallbackError(error)) return memoryFiltered();
        console.error('Error fetching outreach drafts:', error);
        return memoryFiltered();
      }

      return (data || []) as unknown as OutreachDraft[];
    } catch {
      return memoryFiltered();
    }
  }

  /**
   * Human review & approval update: approve, reject, edit copy, or mark sent.
   */
  static async updateDraft(id: string, input: UpdateDraftInput, userId?: string): Promise<OutreachDraft> {
    const updateInMemory = async () => {
      const store = getMemoryDrafts();
      const idx = store.findIndex((d) => d.id === id);
      if (idx === -1) throw new Error('Outreach draft not found');

      const approvedAt =
        input.status === 'approved' ? new Date().toISOString() : store[idx].approved_at;

      store[idx] = {
        ...store[idx],
        ...input,
        approved_at: approvedAt,
        updated_at: new Date().toISOString(),
      };
      LocalStore.save();

      if (input.status === 'sent' && store[idx].lead_id) {
        try {
          await LeadService.updateLead(store[idx].lead_id, userId || '', {
            lead_status: 'Contacted',
          });
        } catch {
          // ignore memory update error
        }
      }

      return store[idx];
    };

    if (!isSupabaseServerConfigured()) {
      return await updateInMemory();
    }

    try {
      const supabase = await createClient();
      const updates: Record<string, unknown> = {
        ...input,
        updated_at: new Date().toISOString(),
      };

      if (input.status === 'approved') {
        updates.approved_at = new Date().toISOString();
      }

      const { data, error } = await supabase
        .from('outreach_drafts')
        .update(updates)
        .eq('id', id)
        .select(`
          *,
          lead:leads (
            id,
            business_name,
            website,
            city,
            state,
            phone,
            lead_score,
            lead_status
          )
        `)
        .single();

      if (error) {
        if (isResilientFallbackError(error)) return await updateInMemory();
        console.error('Error updating draft:', error);
        throw new Error(error.message);
      }

      const updatedDraft = data as unknown as OutreachDraft;

      // When marked 'sent', automatically advance lead status to 'Contacted'
      if (input.status === 'sent' && updatedDraft.lead_id) {
        await supabase
          .from('leads')
          .update({
            lead_status: 'Contacted',
            updated_at: new Date().toISOString(),
          })
          .eq('id', updatedDraft.lead_id);

        await supabase.from('lead_activities').insert({
          lead_id: updatedDraft.lead_id,
          user_id: userId || null,
          activity_type: 'outreach_sent',
          description: `Personalized cold outreach email marked as sent by human agent. Subject: "${updatedDraft.subject}"`,
          metadata: { draft_id: id },
        });
      } else if (input.status === 'approved') {
        await supabase.from('lead_activities').insert({
          lead_id: updatedDraft.lead_id,
          user_id: userId || null,
          activity_type: 'outreach_approved',
          description: `Outreach draft approved for human dispatch: "${updatedDraft.subject}"`,
          metadata: { draft_id: id },
        });
      }

      return updatedDraft;
    } catch (err) {
      if (isResilientFallbackError(err)) return await updateInMemory();
      throw err;
    }
  }

  /**
   * Deletes a draft.
   */
  static async deleteDraft(id: string): Promise<boolean> {
    if (!isSupabaseServerConfigured()) {
      const store = getMemoryDrafts();
      const len = store.length;
      LocalStore.setOutreachDrafts(store.filter((d) => d.id !== id));
      return LocalStore.getData().outreachDrafts.length < len;
    }

    try {
      const supabase = await createClient();
      const { error } = await supabase.from('outreach_drafts').delete().eq('id', id);
      if (error) {
        LocalStore.setOutreachDrafts(getMemoryDrafts().filter((d) => d.id !== id));
        return true;
      }
      return true;
    } catch {
      LocalStore.setOutreachDrafts(getMemoryDrafts().filter((d) => d.id !== id));
      return true;
    }
  }
}
