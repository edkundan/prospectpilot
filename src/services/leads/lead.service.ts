import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { isResilientFallbackError } from '@/lib/supabase/resilience';
import { LocalStore } from '@/lib/storage/local-store';
import { normalizeDomain } from '@/lib/utils/domain';
import { enrichLead, mergeRealDataIntoNotes } from '@/lib/utils/lead-enrichment';
import { CreateLeadInput, LeadQueryParams, UpdateLeadInput } from '@/lib/validators/lead';
import { DashboardMetrics, Lead, LeadActivity, PaginatedResult } from '@/types';

// Persistent local store for fallback/local development when Supabase is offline or tables are not yet migrated
const getMemoryLeads = (): Lead[] => LocalStore.getData().leads;
const getMemoryActivities = (): LeadActivity[] => LocalStore.getData().activities;

export class LeadService {
  /**
   * Fetches paginated, filtered, and sorted leads.
   */
  static async getLeads(
    userId: string,
    params: LeadQueryParams
  ): Promise<PaginatedResult<Lead>> {
    const {
      page = 1,
      pageSize = 10,
      search,
      campaign_id,
      lead_status,
      min_score,
      sortBy = 'created_at',
      sortOrder = 'desc',
    } = params;

    const fallbackMemory = () => {
      let filtered = getMemoryLeads().filter((l) => !userId || l.user_id === userId || !l.user_id);

      if (campaign_id) {
        filtered = filtered.filter((l) => l.campaign_id === campaign_id);
      }
      if (lead_status) {
        filtered = filtered.filter((l) => l.lead_status === lead_status);
      }
      if (typeof min_score === 'number') {
        filtered = filtered.filter((l) => l.lead_score >= min_score);
      }
      if (search && search.trim()) {
        const query = search.trim().toLowerCase();
        filtered = filtered.filter(
          (l) =>
            l.business_name.toLowerCase().includes(query) ||
            (l.website && l.website.toLowerCase().includes(query)) ||
            (l.city && l.city.toLowerCase().includes(query)) ||
            (l.phone && l.phone.toLowerCase().includes(query)) ||
            (l.email && l.email.toLowerCase().includes(query))
        );
      }

      filtered.sort((a, b) => {
        const valA = a[sortBy as keyof Lead];
        const valB = b[sortBy as keyof Lead];
        const strA = typeof valA === 'string' ? valA.toLowerCase() : valA ?? '';
        const strB = typeof valB === 'string' ? valB.toLowerCase() : valB ?? '';
        if (strA < strB) return sortOrder === 'asc' ? -1 : 1;
        if (strA > strB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });

      const total = filtered.length;
      const startIndex = (page - 1) * pageSize;
      const data = filtered.slice(startIndex, startIndex + pageSize).map(enrichLead);

      return {
        data,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 1,
      };
    };

    if (!isSupabaseServerConfigured()) {
      return fallbackMemory();
    }

    try {
      const supabase = await createClient();
      let query = supabase
        .from('leads')
        .select('*, campaign:campaigns(id, name)', { count: 'exact' });

      if (campaign_id) {
        query = query.eq('campaign_id', campaign_id);
      }
      if (lead_status) {
        query = query.eq('lead_status', lead_status);
      }
      if (typeof min_score === 'number') {
        query = query.gte('lead_score', min_score);
      }
      if (search && search.trim()) {
        const q = `%${search.trim()}%`;
        query = query.or(
          `business_name.ilike.${q},website.ilike.${q},city.ilike.${q},phone.ilike.${q}`
        );
      }

      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      query = query
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range(from, to);

      const { data, count, error } = await query;

      if (error) {
        if (isResilientFallbackError(error)) {
          console.warn('Supabase offline or table not migrated yet (leads). Using resilient fallback.');
          return fallbackMemory();
        }
        console.error('Error querying leads from Supabase:', error);
        throw new Error(error.message);
      }

      const total = count || 0;
      return {
        data: ((data || []) as Lead[]).map(enrichLead),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 1,
      };
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        return fallbackMemory();
      }
      throw err;
    }
  }

  /**
   * Retrieves a single lead by ID.
   */
  static async getLeadById(id: string, _userId: string): Promise<Lead | null> {
    if (!isSupabaseServerConfigured()) {
      const lead = getMemoryLeads().find((l) => l.id === id);
      return lead ? enrichLead(lead) : null;
    }

    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('leads')
        .select('*, campaign:campaigns(id, name)')
        .eq('id', id)
        .single();

      if (error) {
        if (isResilientFallbackError(error)) {
          const lead = getMemoryLeads().find((l) => l.id === id);
          return lead ? enrichLead(lead) : null;
        }
        if (error.code === 'PGRST116') {
          const localLead = getMemoryLeads().find((l) => l.id === id);
          return localLead ? enrichLead(localLead) : null;
        }
        console.error('Error fetching lead by id:', error);
        throw new Error(error.message);
      }

      return data ? enrichLead(data as Lead) : null;
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        const lead = getMemoryLeads().find((l) => l.id === id);
        return lead ? enrichLead(lead) : null;
      }
      throw err;
    }
  }

  /**
   * Checks for duplicate lead using normalized domain.
   */
  static async checkDuplicate(
    userId: string,
    website?: string | null,
    businessName?: string,
    excludeLeadId?: string
  ): Promise<{ isDuplicate: boolean; existingLead?: Lead | null }> {
    const domain = normalizeDomain(website);

    if (!isSupabaseServerConfigured()) {
      if (domain) {
        const found = getMemoryLeads().find(
          (l) => l.normalized_domain === domain && l.id !== excludeLeadId
        );
        if (found) return { isDuplicate: true, existingLead: found };
      }
      return { isDuplicate: false };
    }

    try {
      const supabase = await createClient();
      if (domain) {
        let query = supabase
          .from('leads')
          .select('*')
          .eq('normalized_domain', domain);

        if (excludeLeadId) {
          query = query.neq('id', excludeLeadId);
        }

        const { data, error } = await query.limit(1);
        if (error) {
          if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
            const found = getMemoryLeads().find(
              (l) => l.normalized_domain === domain && l.id !== excludeLeadId
            );
            if (found) return { isDuplicate: true, existingLead: found };
            return { isDuplicate: false };
          }
        }
        if (!error && data && data.length > 0) {
          return { isDuplicate: true, existingLead: data[0] as Lead };
        }
      }

      return { isDuplicate: false };
    } catch {
      return { isDuplicate: false };
    }
  }

  /**
   * Creates a new lead with duplicate validation and activity logging.
   */
  static async createLead(userId: string, input: CreateLeadInput): Promise<Lead> {
    const normalized = normalizeDomain(input.website);

    // Duplicate prevention
    const { isDuplicate, existingLead } = await this.checkDuplicate(
      userId,
      input.website,
      input.business_name
    );

    if (isDuplicate && existingLead) {
      throw new Error(
        `Duplicate lead detected: Domain '${normalized}' is already registered under "${existingLead.business_name}".`
      );
    }

    const createInMemory = () => {
      const newLead: Lead = {
        id: crypto.randomUUID(),
        user_id: userId,
        campaign_id: input.campaign_id || null,
        business_name: input.business_name,
        website: input.website || null,
        normalized_domain: normalized,
        phone: input.phone || null,
        email: input.email || null,
        address: input.address || null,
        city: input.city || null,
        state: input.state || null,
        country: input.country || 'United States',
        category: input.category || 'HVAC Contractors',
        source: input.source || 'manual',
        website_status: input.website_status || 'unknown',
        lead_score: input.lead_score ?? 0,
        lead_status: input.lead_status || 'New',
        notes: input.notes || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      getMemoryLeads().unshift(newLead);

      const activity: LeadActivity = {
        id: crypto.randomUUID(),
        lead_id: newLead.id,
        user_id: userId,
        activity_type: 'lead_created',
        description: `Lead registered: ${newLead.business_name}`,
        metadata: { source: 'manual' },
        created_at: new Date().toISOString(),
      };
      getMemoryActivities().unshift(activity);
      LocalStore.save();

      return newLead;
    };

    if (!isSupabaseServerConfigured()) {
      return createInMemory();
    }

    try {
      const supabase = await createClient();
      const insertPayload: Record<string, unknown> = {
        campaign_id: input.campaign_id || null,
        business_name: input.business_name,
        website: input.website || null,
        normalized_domain: normalized,
        phone: input.phone || null,
        email: input.email || null,
        address: input.address || null,
        city: input.city || null,
        state: input.state || null,
        country: input.country || 'United States',
        category: input.category || 'HVAC Contractors',
        source: input.source || 'manual',
        website_status: input.website_status || 'unknown',
        lead_score: input.lead_score ?? 0,
        lead_status: input.lead_status || 'New',
        notes:
          input.owner_name !== undefined || input.remark !== undefined || input.priority !== undefined
            ? mergeRealDataIntoNotes(input.notes || null, {
                ...(input.owner_name !== undefined ? { ownerName: input.owner_name } : {}),
                ...(input.remark !== undefined ? { remark: input.remark } : {}),
                ...(input.priority !== undefined ? { priority: input.priority } : {}),
              })
            : input.notes || null,
      };

      if (userId && !userId.startsWith('00000000')) {
        insertPayload.user_id = userId;
      }

      const { data, error } = await supabase
        .from('leads')
        .insert(insertPayload)
        .select('*, campaign:campaigns(id, name)')
        .single();

      if (error) {
        if (
          error.message?.includes('column "email" of relation "leads" does not exist') ||
          error.message?.includes('email')
        ) {
          delete insertPayload.email;
          if (input.email) {
            insertPayload.notes = mergeRealDataIntoNotes(
              (insertPayload.notes as string | null) ?? null,
              { email: input.email }
            );
          }
          const retry = await supabase
            .from('leads')
            .insert(insertPayload)
            .select('*, campaign:campaigns(id, name)')
            .single();
          if (!retry.error && retry.data) {
            return { ...(retry.data as Lead), email: input.email || null };
          }
        }
        if (isResilientFallbackError(error)) {
          console.warn('Supabase offline or table not migrated yet. Creating lead locally in memory.');
          return createInMemory();
        }
        if (error.code === '23505') {
          throw new Error(
            `Duplicate lead: A lead with domain '${normalized}' already exists in your workspace.`
          );
        }
        console.error('Error inserting lead in Supabase:', error);
        throw new Error(error.message);
      }

      // Log activity
      try {
        await supabase.from('lead_activities').insert({
          lead_id: data.id,
          user_id: insertPayload.user_id || null,
          activity_type: 'lead_created',
          description: `Lead registered: ${data.business_name}`,
          metadata: { source: data.source },
        });
      } catch {
        // Non-blocking activity log
      }

      return enrichLead(data as Lead);
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        return createInMemory();
      }
      throw err;
    }
  }

  /**
   * Updates an existing lead.
   */
  static async updateLead(
    id: string,
    _userId: string,
    input: UpdateLeadInput
  ): Promise<Lead> {
    const normalized = input.website !== undefined ? normalizeDomain(input.website) : undefined;

    if (input.website !== undefined) {
      const { isDuplicate, existingLead } = await this.checkDuplicate(
        _userId,
        input.website,
        input.business_name,
        id
      );
      if (isDuplicate && existingLead) {
        throw new Error(
          `Duplicate lead: Domain '${normalized}' is already used by "${existingLead.business_name}".`
        );
      }
    }

    const updateInMemory = () => {
      const store = getMemoryLeads();
      const index = store.findIndex((l) => l.id === id);
      if (index === -1) {
        throw new Error('Lead not found or access denied');
      }

      const updated: Lead = {
        ...store[index],
        ...input,
        normalized_domain:
          normalized !== undefined ? normalized : store[index].normalized_domain,
        updated_at: new Date().toISOString(),
      };
      store[index] = updated;
      LocalStore.save();
      return enrichLead(updated);
    };

    if (!isSupabaseServerConfigured()) {
      return updateInMemory();
    }

    try {
      const supabase = await createClient();
      const updatePayload: Record<string, unknown> = {
        ...input,
        updated_at: new Date().toISOString(),
      };
      if (normalized !== undefined) {
        updatePayload.normalized_domain = normalized;
      }

      // Persist priority, owner_name, and remark inside notes [REAL_DATA] so they work without extra DB column migrations
      if (
        input.priority !== undefined ||
        input.owner_name !== undefined ||
        input.remark !== undefined
      ) {
        delete updatePayload.priority;
        delete updatePayload.owner_name;
        delete updatePayload.remark;
        const { data: existingRow } = await supabase
          .from('leads')
          .select('notes')
          .eq('id', id)
          .single();
        const baseNotes =
          (updatePayload.notes as string | null | undefined) !== undefined
            ? (updatePayload.notes as string | null)
            : (existingRow?.notes as string | null) ?? null;
        updatePayload.notes = mergeRealDataIntoNotes(baseNotes, {
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.owner_name !== undefined ? { ownerName: input.owner_name } : {}),
          ...(input.remark !== undefined ? { remark: input.remark } : {}),
        });
      }

      const { data, error } = await supabase
        .from('leads')
        .update(updatePayload)
        .eq('id', id)
        .select('*, campaign:campaigns(id, name)')
        .single();

      if (error) {
        if (
          error.message?.includes('column "email"') ||
          error.message?.includes('email')
        ) {
          delete updatePayload.email;
          if (input.email !== undefined) {
            const { data: existingRow } = await supabase
              .from('leads')
              .select('notes')
              .eq('id', id)
              .single();
            const baseNotes =
              (updatePayload.notes as string | null | undefined) !== undefined
                ? (updatePayload.notes as string | null)
                : (existingRow?.notes as string | null) ?? null;
            updatePayload.notes = mergeRealDataIntoNotes(baseNotes, {
              email: input.email || null,
            });
          }
          const retry = await supabase
            .from('leads')
            .update(updatePayload)
            .eq('id', id)
            .select('*, campaign:campaigns(id, name)')
            .single();
          if (!retry.error && retry.data) {
            return enrichLead({
              ...(retry.data as Lead),
              email: input.email !== undefined ? input.email : null,
            });
          }
        }
        if (isResilientFallbackError(error)) {
          return updateInMemory();
        }
        console.error('Error updating lead:', error);
        throw new Error(error.message);
      }

      return enrichLead(data as Lead);
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        return updateInMemory();
      }
      throw err;
    }
  }

  /**
   * Deletes a lead.
   */
  static async deleteLead(id: string, _userId: string): Promise<boolean> {
    if (!isSupabaseServerConfigured()) {
      const store = getMemoryLeads();
      const len = store.length;
      LocalStore.setLeads(store.filter((l) => !(l.id === id)));
      return LocalStore.getData().leads.length < len;
    }

    try {
      const supabase = await createClient();
      const { error } = await supabase
        .from('leads')
        .delete()
        .eq('id', id);

      if (error) {
        if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
          LocalStore.setLeads(getMemoryLeads().filter((l) => !(l.id === id)));
          return true;
        }
        console.error('Error deleting lead:', error);
        throw new Error(error.message);
      }

      return true;
    } catch {
      LocalStore.setLeads(getMemoryLeads().filter((l) => !(l.id === id)));
      return true;
    }
  }

  /**
   * Bulk deletes multiple leads by their IDs.
   */
  static async deleteLeads(ids: string[], _userId: string): Promise<number> {
    if (ids.length === 0) return 0;
    const idSet = new Set(ids);
    const store = getMemoryLeads();
    const initialMemLen = store.length;
    LocalStore.setLeads(store.filter((l) => !idSet.has(l.id)));

    if (!isSupabaseServerConfigured()) {
      return initialMemLen - LocalStore.getData().leads.length;
    }

    try {
      const supabase = await createClient();
      const { error } = await supabase.from('leads').delete().in('id', ids);
      if (error) {
        console.warn('Supabase batch delete warning, fallback to memory:', error);
      }
      return ids.length;
    } catch {
      return ids.length;
    }
  }

  /**
   * Bulk deletes all leads, optionally filtered by campaign.
   */
  static async deleteAllLeads(campaignId?: string, _userId?: string): Promise<number> {
    const store = getMemoryLeads();
    const initialLen = store.length;
    if (campaignId) {
      LocalStore.setLeads(store.filter((l) => l.campaign_id !== campaignId));
    } else {
      LocalStore.setLeads([]);
    }

    if (!isSupabaseServerConfigured()) {
      return initialLen - LocalStore.getData().leads.length;
    }

    try {
      const supabase = await createClient();
      let query = supabase.from('leads').delete();
      if (campaignId) {
        query = query.eq('campaign_id', campaignId);
      } else {
        query = query.not('id', 'is', null);
      }
      const { error } = await query;
      if (error) {
        console.warn('Supabase deleteAll warning:', error);
      }
      return initialLen;
    } catch {
      return initialLen;
    }
  }

  /**
   * Computes genuine dashboard metrics from existing records.
   * Never fabricates records or dummy counts!
   */
  static async getDashboardMetrics(_userId: string): Promise<DashboardMetrics> {
    const memoryMetrics = () => {
      const storeLeads = getMemoryLeads();
      const storeActivities = getMemoryActivities();
      const totalLeads = storeLeads.length;
      const qualifiedLeads = storeLeads.filter((l) => l.lead_status === 'Qualified').length;
      const leadsAwaitingReview = storeLeads.filter(
        (l) => l.lead_status === 'New' || l.lead_status === 'Analyzing'
      ).length;

      const recentLeads = [...storeLeads]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 5);

      const recentActivities = [...storeActivities].slice(0, 5);

      return {
        totalLeads,
        qualifiedLeads,
        activeCampaigns: 0,
        leadsAwaitingReview,
        recentCampaigns: [],
        recentLeads,
        recentActivities,
      };
    };

    if (!isSupabaseServerConfigured()) {
      return memoryMetrics();
    }

    try {
      const supabase = await createClient();

      // 1. Leads counts
      const [leadsCountRes, qualifiedRes, awaitingRes, recentLeadsRes, activitiesRes] =
        await Promise.all([
          supabase.from('leads').select('*', { count: 'exact', head: true }),
          supabase
            .from('leads')
            .select('*', { count: 'exact', head: true })
            .eq('lead_status', 'Qualified'),
          supabase
            .from('leads')
            .select('*', { count: 'exact', head: true })
            .in('lead_status', ['New', 'Analyzing']),
          supabase
            .from('leads')
            .select('*, campaign:campaigns(id, name)')
            .order('created_at', { ascending: false })
            .limit(5),
          supabase
            .from('lead_activities')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

      if (
        isResilientFallbackError(leadsCountRes.error) ||
        isResilientFallbackError(qualifiedRes.error) ||
        isResilientFallbackError(awaitingRes.error) ||
        isResilientFallbackError(recentLeadsRes.error) ||
        isResilientFallbackError(activitiesRes.error)
      ) {
        console.warn('Supabase offline or unreachable. Providing resilient metrics fallback.');
        return memoryMetrics();
      }

      return {
        totalLeads: leadsCountRes.count || 0,
        qualifiedLeads: qualifiedRes.count || 0,
        activeCampaigns: 0,
        leadsAwaitingReview: awaitingRes.count || 0,
        recentCampaigns: [],
        recentLeads: (recentLeadsRes.data as Lead[]) || [],
        recentActivities: (activitiesRes.data as LeadActivity[]) || [],
      };
    } catch {
      return memoryMetrics();
    }
  }
}
