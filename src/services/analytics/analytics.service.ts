import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { isResilientFallbackError } from '@/lib/supabase/resilience';
import { AnalyticsData, ReplySentiment, Lead } from '@/types';
import { CampaignService } from '@/services/campaigns/campaign.service';
import { FollowUpService } from '@/services/followups/followup.service';

export class AnalyticsService {
  /**
   * Generates genuine, real-data analytics across the entire workspace or a single campaign.
   */
  static async getAnalytics(userId: string, campaignId?: string): Promise<AnalyticsData> {
    const memoryAnalytics = (): AnalyticsData => ({
      totalLeads: 0,
      auditedLeads: 0,
      qualifiedLeads: 0,
      contactedLeads: 0,
      interestedLeads: 0,
      convertedLeads: 0,
      disqualifiedLeads: 0,
      auditCoverageRate: 0,
      qualificationRate: 0,
      contactRate: 0,
      responseRate: 0,
      conversionRate: 0,
      funnelStages: [
        { stage: 'Discovered', count: 0, percentage: 100 },
        { stage: 'Audited', count: 0, percentage: 0 },
        { stage: 'Qualified', count: 0, percentage: 0 },
        { stage: 'Contacted', count: 0, percentage: 0 },
        { stage: 'Interested', count: 0, percentage: 0 },
        { stage: 'Converted', count: 0, percentage: 0 },
      ],
      opportunityPriorityDistribution: { critical: 0, high: 0, medium: 0, low: 0 },
      sentimentDistribution: {
        interested: 0,
        question: 0,
        objection: 0,
        not_interested: 0,
        unsubscribe: 0,
      },
      pendingFollowUpsCount: 0,
      campaignPerformance: [],
    });

    if (!isSupabaseServerConfigured()) {
      return memoryAnalytics();
    }

    try {
      const supabase = await createClient();

      // 1. Fetch leads
      let leadsQuery = supabase.from('leads').select('*');
      if (campaignId) leadsQuery = leadsQuery.eq('campaign_id', campaignId);
      const { data: leadsData, error: leadsErr } = await leadsQuery;

      if (leadsErr) {
        if (isResilientFallbackError(leadsErr)) return memoryAnalytics();
        throw new Error(leadsErr.message);
      }

      const leads = (leadsData || []) as Lead[];
      const totalLeads = leads.length;

      // 2. Fetch audits
      const { data: auditsData } = await supabase.from('lead_audits').select('lead_id, opportunity_score');
      const auditedLeadIds = new Set((auditsData || []).map((a) => a.lead_id));
      const auditedLeads = leads.filter((l) => auditedLeadIds.has(l.id) || l.website_status === 'live').length;

      // 3. Funnel counts
      const qualifiedLeads = leads.filter((l) => l.lead_score >= 50 || l.lead_status === 'Qualified').length;
      const contactedLeads = leads.filter((l) => ['Contacted', 'Interested', 'Converted'].includes(l.lead_status)).length;
      const interestedLeads = leads.filter((l) => ['Interested', 'Converted'].includes(l.lead_status)).length;
      const convertedLeads = leads.filter((l) => l.lead_status === 'Converted').length;
      const disqualifiedLeads = leads.filter((l) => l.lead_status === 'Disqualified').length;

      // 4. Rates
      const auditCoverageRate = totalLeads > 0 ? Math.round((auditedLeads / totalLeads) * 100) : 0;
      const qualificationRate = totalLeads > 0 ? Math.round((qualifiedLeads / totalLeads) * 100) : 0;
      const contactRate = qualifiedLeads > 0 ? Math.round((contactedLeads / qualifiedLeads) * 100) : 0;
      const responseRate = contactedLeads > 0 ? Math.round((interestedLeads / contactedLeads) * 100) : 0;
      const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

      // 5. Funnel stages
      const funnelStages = [
        { stage: 'Discovered', count: totalLeads, percentage: 100 },
        { stage: 'Audited', count: auditedLeads, percentage: auditCoverageRate },
        { stage: 'Qualified', count: qualifiedLeads, percentage: qualificationRate },
        { stage: 'Contacted', count: contactedLeads, percentage: totalLeads > 0 ? Math.round((contactedLeads / totalLeads) * 100) : 0 },
        { stage: 'Interested', count: interestedLeads, percentage: totalLeads > 0 ? Math.round((interestedLeads / totalLeads) * 100) : 0 },
        { stage: 'Converted', count: convertedLeads, percentage: conversionRate },
      ];

      // 6. Opportunity Priority Distribution
      const priorityDist = { critical: 0, high: 0, medium: 0, low: 0 };
      leads.forEach((l) => {
        if (l.lead_score >= 75) priorityDist.critical++;
        else if (l.lead_score >= 55) priorityDist.high++;
        else if (l.lead_score >= 35) priorityDist.medium++;
        else priorityDist.low++;
      });

      // 7. Sentiment distribution & follow-ups
      const sentimentDist: Record<ReplySentiment, number> = {
        interested: 0,
        question: 0,
        objection: 0,
        not_interested: 0,
        unsubscribe: 0,
      };

      const replies = await FollowUpService.getReplies({ limit: 100 });
      replies.forEach((r) => {
        if (sentimentDist[r.sentiment] !== undefined) {
          sentimentDist[r.sentiment]++;
        }
      });

      const pendingFollowUps = await FollowUpService.getFollowUps({ status: 'pending', limit: 100 });

      // 8. Campaign Performance
      const campaigns = await CampaignService.getCampaigns(userId);
      const campaignPerformance = campaigns.map((c) => {
        const cLeads = leads.filter((l) => l.campaign_id === c.id);
        const cTotal = cLeads.length;
        const cQual = cLeads.filter((l) => l.lead_score >= (c.minimum_score || 50) || l.lead_status === 'Qualified').length;
        const cContact = cLeads.filter((l) => ['Contacted', 'Interested', 'Converted'].includes(l.lead_status)).length;
        const cConv = cLeads.filter((l) => l.lead_status === 'Converted').length;
        return {
          id: c.id,
          name: c.name,
          totalLeads: cTotal,
          qualifiedLeads: cQual,
          contactedLeads: cContact,
          convertedLeads: cConv,
          conversionRate: cTotal > 0 ? Math.round((cConv / cTotal) * 100) : 0,
        };
      });

      return {
        totalLeads,
        auditedLeads,
        qualifiedLeads,
        contactedLeads,
        interestedLeads,
        convertedLeads,
        disqualifiedLeads,
        auditCoverageRate,
        qualificationRate,
        contactRate,
        responseRate,
        conversionRate,
        funnelStages,
        opportunityPriorityDistribution: priorityDist,
        sentimentDistribution: sentimentDist,
        pendingFollowUpsCount: pendingFollowUps.length,
        campaignPerformance,
      };
    } catch (err) {
      if (isResilientFallbackError(err)) return memoryAnalytics();
      console.error('Analytics aggregation error:', err);
      return memoryAnalytics();
    }
  }
}
