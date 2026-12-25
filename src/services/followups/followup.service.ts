import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { isResilientFallbackError } from '@/lib/supabase/resilience';
import { LocalStore } from '@/lib/storage/local-store';
import { LeadService } from '@/services/leads/lead.service';
import { FollowUpTask, FollowUpStatus, LeadReply, ReplySentiment, LeadStatus } from '@/types';

const getMemoryFollowUps = (): FollowUpTask[] => LocalStore.getData().followUps;
const getMemoryReplies = (): LeadReply[] => LocalStore.getData().replies;

export interface ScheduleFollowUpInput {
  leadId: string;
  userId?: string;
  outreachDraftId?: string;
  sequenceStep?: number;
  title: string;
  scheduledAt: string;
  notes?: string;
}

export interface RecordReplyInput {
  leadId: string;
  userId?: string;
  replyText: string;
  channel?: string;
  sentiment?: ReplySentiment;
}

export class FollowUpService {
  /**
   * Schedules a follow-up task for an agency sales representative.
   */
  static async scheduleFollowUp(input: ScheduleFollowUpInput): Promise<FollowUpTask> {
    const task: FollowUpTask = {
      id: crypto.randomUUID(),
      lead_id: input.leadId,
      user_id: input.userId || null,
      outreach_draft_id: input.outreachDraftId || null,
      sequence_step: input.sequenceStep || 1,
      title: input.title,
      scheduled_at: input.scheduledAt,
      status: 'pending',
      notes: input.notes || null,
      completed_at: null,
      created_at: new Date().toISOString(),
    };

    if (isSupabaseServerConfigured()) {
      try {
        const supabase = await createClient();
        const { data, error } = await supabase
          .from('follow_ups')
          .insert({
            id: task.id,
            lead_id: task.lead_id,
            user_id: task.user_id,
            outreach_draft_id: task.outreach_draft_id,
            sequence_step: task.sequence_step,
            title: task.title,
            scheduled_at: task.scheduled_at,
            status: task.status,
            notes: task.notes,
          })
          .select()
          .single();

        if (error) {
          if (!isResilientFallbackError(error)) {
            console.error('Error scheduling follow-up in Supabase:', error);
          }
          getMemoryFollowUps().unshift(task);
          LocalStore.save();
        } else if (data) {
          task.id = data.id;
        }

        // Log activity
        await supabase.from('lead_activities').insert({
          lead_id: task.lead_id,
          user_id: task.user_id,
          activity_type: 'followup_scheduled',
          description: `Follow-up task scheduled: "${task.title}" for ${new Date(task.scheduled_at).toLocaleDateString()}`,
          metadata: { sequence_step: task.sequence_step },
        });
      } catch {
        getMemoryFollowUps().unshift(task);
        LocalStore.save();
      }
    } else {
      getMemoryFollowUps().unshift(task);
      LocalStore.save();
    }

    return task;
  }

  /**
   * Automatically creates standard multi-touch follow-up tasks when initial outreach is sent.
   */
  static async createFollowUpSequence(leadId: string, userId?: string, outreachDraftId?: string): Promise<FollowUpTask[]> {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    const sequencePlan = [
      {
        step: 2,
        title: 'Step 2: 3-Day Value Hook (Case study / quick video)',
        scheduledAt: new Date(now + 3 * day).toISOString(),
        notes: 'Follow up referencing after-hours booking funnel data.',
      },
      {
        step: 3,
        title: 'Step 3: 7-Day Mobile Breakdown Check',
        scheduledAt: new Date(now + 7 * day).toISOString(),
        notes: 'Highlight smartphone emergency callout and tap-to-call observations.',
      },
      {
        step: 4,
        title: 'Step 4: 14-Day Final Touchpoint / Door Open',
        scheduledAt: new Date(now + 14 * day).toISOString(),
        notes: 'Polite breakup email keeping the door open for seasonal HVAC peaks.',
      },
    ];

    const created: FollowUpTask[] = [];
    for (const item of sequencePlan) {
      const task = await this.scheduleFollowUp({
        leadId,
        userId,
        outreachDraftId,
        sequenceStep: item.step,
        title: item.title,
        scheduledAt: item.scheduledAt,
        notes: item.notes,
      });
      created.push(task);
    }

    return created;
  }

  /**
   * Retrieves follow-up tasks with lead details.
   */
  static async getFollowUps(params: {
    leadId?: string;
    status?: FollowUpStatus;
    overdueOnly?: boolean;
    limit?: number;
  }): Promise<FollowUpTask[]> {
    const { leadId, status, overdueOnly, limit = 50 } = params;

    const memoryFiltered = () => {
      let result = [...getMemoryFollowUps()];
      if (leadId) result = result.filter((f) => f.lead_id === leadId);
      if (status) result = result.filter((f) => f.status === status);
      if (overdueOnly) {
        const now = new Date().toISOString();
        result = result.filter((f) => f.status === 'pending' && f.scheduled_at < now);
      }
      return result.slice(0, limit);
    };

    if (!isSupabaseServerConfigured()) {
      return memoryFiltered();
    }

    try {
      const supabase = await createClient();
      let query = supabase
        .from('follow_ups')
        .select(`
          *,
          lead:leads (
            id,
            business_name,
            website,
            city,
            state,
            phone,
            lead_status
          )
        `)
        .order('scheduled_at', { ascending: true })
        .limit(limit);

      if (leadId) query = query.eq('lead_id', leadId);
      if (status) query = query.eq('status', status);
      if (overdueOnly) {
        query = query.eq('status', 'pending').lt('scheduled_at', new Date().toISOString());
      }

      const { data, error } = await query;
      if (error) {
        if (isResilientFallbackError(error)) return memoryFiltered();
        console.error('Error fetching follow-ups:', error);
        return memoryFiltered();
      }

      return (data || []) as unknown as FollowUpTask[];
    } catch {
      return memoryFiltered();
    }
  }

  /**
   * Updates a follow-up status (e.g. completed, snoozed, cancelled).
   */
  static async updateFollowUp(
    id: string,
    status: FollowUpStatus,
    notes?: string,
    rescheduleDate?: string,
    userId?: string
  ): Promise<FollowUpTask> {
    const updateInMemory = () => {
      const store = getMemoryFollowUps();
      const idx = store.findIndex((f) => f.id === id);
      if (idx === -1) throw new Error('Follow-up task not found');

      store[idx] = {
        ...store[idx],
        status,
        notes: notes !== undefined ? notes : store[idx].notes,
        scheduled_at: rescheduleDate || store[idx].scheduled_at,
        completed_at: status === 'completed' ? new Date().toISOString() : null,
      };
      LocalStore.save();
      return store[idx];
    };

    if (!isSupabaseServerConfigured()) {
      return updateInMemory();
    }

    try {
      const supabase = await createClient();
      const updates: Record<string, unknown> = {
        status,
        completed_at: status === 'completed' ? new Date().toISOString() : null,
      };
      if (notes !== undefined) updates.notes = notes;
      if (rescheduleDate) updates.scheduled_at = rescheduleDate;

      const { data, error } = await supabase
        .from('follow_ups')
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
            lead_status
          )
        `)
        .single();

      if (error) {
        if (isResilientFallbackError(error)) return updateInMemory();
        throw new Error(error.message);
      }

      const task = data as unknown as FollowUpTask;
      if (status === 'completed') {
        await supabase.from('lead_activities').insert({
          lead_id: task.lead_id,
          user_id: userId || null,
          activity_type: 'followup_completed',
          description: `Follow-up completed: "${task.title}"`,
          metadata: { follow_up_id: id },
        });
      }

      return task;
    } catch (err) {
      if (isResilientFallbackError(err)) return updateInMemory();
      throw err;
    }
  }

  /**
   * Classifies prospect reply sentiment based on text heuristics.
   */
  static classifySentiment(text: string): ReplySentiment {
    const lower = text.toLowerCase();

    if (/\b(remove|unsubscribe|stop|leave me alone|not interested|take me off|do not email)\b/.test(lower)) {
      return 'not_interested';
    }

    if (/\b(yes|sure|sounds good|send it|interested|free to chat|call me|schedule|love to see|send video|walkthrough)\b/.test(lower)) {
      return 'interested';
    }

    if (/\b(cost|pricing|how much|what is this|who are you|more details|question|what company)\b/.test(lower)) {
      return 'question';
    }

    if (/\b(busy|already have|using someone|in-house|later|next year|bad timing|budget)\b/.test(lower)) {
      return 'objection';
    }

    return 'question';
  }

  /**
   * Generates a suggested response based on sentiment and HVAC context.
   */
  static generateSuggestedResponse(sentiment: ReplySentiment, businessName: string): string {
    switch (sentiment) {
      case 'interested':
        return `Thanks for getting back to me! Here is a 90-second Loom recording showing the exact after-hours booking funnel we set up for ${businessName}: [Link]. Are you free for a quick 10-minute discovery call this Thursday at 10 AM or 2 PM CT?`;
      case 'question':
        return `Great question! We build turnkey automated dispatch funnels and AI receptionists specifically for residential HVAC contractors. There are zero upfront software migration fees. Would a brief 5-minute call tomorrow work to answer any questions?`;
      case 'objection':
        return `Completely understand that timing is busy right now. I will make a note to follow up before the next seasonal weather peak. If anything comes up with your online booking in the meantime, feel free to reach out anytime!`;
      case 'not_interested':
      case 'unsubscribe':
      default:
        return `Understood—I have removed ${businessName} from our outreach list. Wishing you and your team continued success!`;
    }
  }

  /**
   * Records an inbound prospect reply, analyzes sentiment, and advances lead status.
   */
  static async recordReply(input: RecordReplyInput): Promise<LeadReply> {
    const { leadId, userId, replyText, channel = 'email' } = input;
    const sentiment = input.sentiment || this.classifySentiment(replyText);

    // Look up lead to personalize suggested response
    const lead = await LeadService.getLeadById(leadId, userId || '');
    const businessName = lead?.business_name || 'Prospect';
    const suggested = this.generateSuggestedResponse(sentiment, businessName);

    const reply: LeadReply = {
      id: crypto.randomUUID(),
      lead_id: leadId,
      user_id: userId || null,
      channel,
      sentiment,
      reply_text: replyText,
      suggested_response: suggested,
      received_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      lead: lead ? {
        id: lead.id,
        business_name: lead.business_name,
        city: lead.city,
        state: lead.state,
        lead_status: lead.lead_status,
      } : null,
    };

    // Determine target lead status transition
    let targetStatus: LeadStatus | null = null;
    if (sentiment === 'interested') {
      targetStatus = 'Interested';
    } else if (sentiment === 'not_interested' || sentiment === 'unsubscribe') {
      targetStatus = 'Not Interested';
    }

    if (isSupabaseServerConfigured()) {
      try {
        const supabase = await createClient();
        const { data, error } = await supabase
          .from('lead_replies')
          .insert({
            id: reply.id,
            lead_id: reply.lead_id,
            user_id: reply.user_id,
            channel: reply.channel,
            sentiment: reply.sentiment,
            reply_text: reply.reply_text,
            suggested_response: reply.suggested_response,
          })
          .select()
          .single();

        if (error) {
          if (!isResilientFallbackError(error)) {
            console.error('Error inserting reply to Supabase:', error);
          }
          getMemoryReplies().unshift(reply);
          LocalStore.save();
        } else if (data) {
          reply.id = data.id;
        }

        // Advance lead status if appropriate
        if (targetStatus) {
          await LeadService.updateLead(leadId, userId || '', { lead_status: targetStatus });
        }

        // Log reply activity
        await supabase.from('lead_activities').insert({
          lead_id: leadId,
          user_id: userId || null,
          activity_type: 'reply_received',
          description: `Prospect reply received via ${channel} [Sentiment: ${sentiment}]: "${replyText.slice(0, 80)}..."`,
          metadata: { sentiment, reply_id: reply.id },
        });
      } catch {
        getMemoryReplies().unshift(reply);
        LocalStore.save();
        if (targetStatus) {
          try {
            await LeadService.updateLead(leadId, userId || '', { lead_status: targetStatus });
          } catch {}
        }
      }
    } else {
      getMemoryReplies().unshift(reply);
      LocalStore.save();
      if (targetStatus) {
        try {
          await LeadService.updateLead(leadId, userId || '', { lead_status: targetStatus });
        } catch {}
      }
    }

    return reply;
  }

  /**
   * Retrieves reply history for a lead or across workspace.
   */
  static async getReplies(params: { leadId?: string; sentiment?: ReplySentiment; limit?: number }): Promise<LeadReply[]> {
    const { leadId, sentiment, limit = 50 } = params;

    const memoryFiltered = () => {
      let res = [...getMemoryReplies()];
      if (leadId) res = res.filter((r) => r.lead_id === leadId);
      if (sentiment) res = res.filter((r) => r.sentiment === sentiment);
      return res.slice(0, limit);
    };

    if (!isSupabaseServerConfigured()) {
      return memoryFiltered();
    }

    try {
      const supabase = await createClient();
      let query = supabase
        .from('lead_replies')
        .select(`
          *,
          lead:leads (
            id,
            business_name,
            city,
            state,
            lead_status
          )
        `)
        .order('received_at', { ascending: false })
        .limit(limit);

      if (leadId) query = query.eq('lead_id', leadId);
      if (sentiment) query = query.eq('sentiment', sentiment);

      const { data, error } = await query;
      if (error) {
        if (isResilientFallbackError(error)) return memoryFiltered();
        console.error('Error fetching replies:', error);
        return memoryFiltered();
      }

      return (data || []) as unknown as LeadReply[];
    } catch {
      return memoryFiltered();
    }
  }
}
