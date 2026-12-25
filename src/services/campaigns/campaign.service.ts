import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { isResilientFallbackError } from '@/lib/supabase/resilience';
import { LocalStore } from '@/lib/storage/local-store';
import { CreateCampaignInput, UpdateCampaignInput } from '@/lib/validators/campaign';
import { Campaign } from '@/types';

interface CampaignDbRow {
  id: string;
  user_id: string | null;
  name: string;
  country: string;
  state: string | null;
  city: string | null;
  business_category: string;
  target_leads: number;
  minimum_score: number;
  status: 'draft' | 'active' | 'paused' | 'completed';
  created_at: string;
  updated_at: string;
  leads?: Array<{ id: string; lead_status: string }>;
}

// Persistent local store for fallback/local development when Supabase is offline or tables are not yet migrated
const getMemoryCampaigns = (): Campaign[] => LocalStore.getData().campaigns;

export class CampaignService {
  /**
   * Retrieves all campaigns.
   */
  static async getCampaigns(userId: string): Promise<Campaign[]> {
    if (!isSupabaseServerConfigured()) {
      return getMemoryCampaigns().filter((c) => !userId || c.user_id === userId || !c.user_id);
    }

    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('campaigns')
        .select(`
          *,
          leads (id, lead_status)
        `)
        .order('created_at', { ascending: false });

      if (error) {
        if (isResilientFallbackError(error)) {
          console.warn('Supabase offline or table not migrated yet. Using persistent local store.');
          return getMemoryCampaigns().filter((c) => !userId || c.user_id === userId || !c.user_id);
        }
        console.error('Error fetching campaigns from Supabase:', error);
        throw new Error(error.message);
      }

      const rows = (data || []) as unknown as CampaignDbRow[];

      return rows.map((row) => {
        const leads = row.leads || [];
        const qualified = leads.filter((l) => l.lead_status === 'Qualified').length;
        return {
          id: row.id,
          user_id: row.user_id || userId,
          name: row.name,
          country: row.country,
          state: row.state,
          city: row.city,
          business_category: row.business_category,
          target_leads: row.target_leads,
          minimum_score: row.minimum_score,
          status: row.status,
          created_at: row.created_at,
          updated_at: row.updated_at,
          leads_count: leads.length,
          qualified_count: qualified,
        };
      });
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        console.warn('Supabase offline or unreachable. Using persistent local store.');
        return getMemoryCampaigns().filter((c) => !userId || c.user_id === userId || !c.user_id);
      }
      throw err;
    }
  }

  /**
   * Retrieves a single campaign by ID.
   */
  static async getCampaignById(id: string, userId: string): Promise<Campaign | null> {
    if (!isSupabaseServerConfigured()) {
      const found = getMemoryCampaigns().find((c) => c.id === id);
      return found || null;
    }

    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('campaigns')
        .select(`
          *,
          leads (id, lead_status)
        `)
        .eq('id', id)
        .single();

      if (error) {
        if (isResilientFallbackError(error)) {
          const found = getMemoryCampaigns().find((c) => c.id === id);
          return found || null;
        }
        if (error.code === 'PGRST116') {
          const found = getMemoryCampaigns().find((c) => c.id === id);
          return found || null;
        }
        console.error('Error fetching campaign by id:', error);
        throw new Error(error.message);
      }

      const row = data as unknown as CampaignDbRow;
      const leads = row.leads || [];
      return {
        id: row.id,
        user_id: row.user_id || userId,
        name: row.name,
        country: row.country,
        state: row.state,
        city: row.city,
        business_category: row.business_category,
        target_leads: row.target_leads,
        minimum_score: row.minimum_score,
        status: row.status,
        created_at: row.created_at,
        updated_at: row.updated_at,
        leads_count: leads.length,
        qualified_count: leads.filter((l) => l.lead_status === 'Qualified').length,
      };
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        const found = getMemoryCampaigns().find((c) => c.id === id);
        return found || null;
      }
      throw err;
    }
  }

  /**
   * Creates a new campaign.
   */
  static async createCampaign(userId: string, input: CreateCampaignInput): Promise<Campaign> {
    if (!isSupabaseServerConfigured()) {
      const newCampaign: Campaign = {
        id: crypto.randomUUID(),
        user_id: userId,
        name: input.name,
        country: input.country || 'United States',
        state: input.state || null,
        city: input.city || null,
        business_category: input.business_category || 'HVAC Contractors',
        target_leads: input.target_leads ?? 100,
        minimum_score: input.minimum_score ?? 50,
        status: input.status || 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        leads_count: 0,
        qualified_count: 0,
      };
      getMemoryCampaigns().unshift(newCampaign);
      LocalStore.save();
      return newCampaign;
    }

    try {
      const supabase = await createClient();
      const insertPayload: Record<string, unknown> = {
        name: input.name,
        country: input.country || 'United States',
        state: input.state || null,
        city: input.city || null,
        business_category: input.business_category || 'HVAC Contractors',
        target_leads: input.target_leads,
        minimum_score: input.minimum_score,
        status: input.status || 'active',
      };

      if (userId && !userId.startsWith('00000000')) {
        insertPayload.user_id = userId;
      }

      const { data, error } = await supabase
        .from('campaigns')
        .insert(insertPayload)
        .select()
        .single();

      if (error) {
        if (isResilientFallbackError(error)) {
          console.warn('Supabase offline or table not migrated yet. Creating locally in memory.');
          const newCampaign: Campaign = {
            id: crypto.randomUUID(),
            user_id: userId,
            name: input.name,
            country: input.country || 'United States',
            state: input.state || null,
            city: input.city || null,
            business_category: input.business_category || 'HVAC Contractors',
            target_leads: input.target_leads ?? 100,
            minimum_score: input.minimum_score ?? 50,
            status: input.status || 'active',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            leads_count: 0,
            qualified_count: 0,
          };
          getMemoryCampaigns().unshift(newCampaign);
          LocalStore.save();
          return newCampaign;
        }
        console.error('Error inserting campaign in Supabase:', error);
        throw new Error(error.message);
      }

      return {
        ...data,
        leads_count: 0,
        qualified_count: 0,
      };
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        const newCampaign: Campaign = {
          id: crypto.randomUUID(),
          user_id: userId,
          name: input.name,
          country: input.country || 'United States',
          state: input.state || null,
          city: input.city || null,
          business_category: input.business_category || 'HVAC Contractors',
          target_leads: input.target_leads ?? 100,
          minimum_score: input.minimum_score ?? 50,
          status: input.status || 'active',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          leads_count: 0,
          qualified_count: 0,
        };
        getMemoryCampaigns().unshift(newCampaign);
        LocalStore.save();
        return newCampaign;
      }
      throw err;
    }
  }

  /**
   * Updates an existing campaign.
   */
  static async updateCampaign(
    id: string,
    _userId: string,
    input: UpdateCampaignInput
  ): Promise<Campaign> {
    if (!isSupabaseServerConfigured()) {
      const store = getMemoryCampaigns();
      const index = store.findIndex((c) => c.id === id);
      if (index === -1) {
        throw new Error('Campaign not found');
      }
      store[index] = {
        ...store[index],
        ...input,
        updated_at: new Date().toISOString(),
      };
      LocalStore.save();
      return store[index];
    }

    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('campaigns')
        .update({
          ...input,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        if (isResilientFallbackError(error)) {
          const store = getMemoryCampaigns();
          const index = store.findIndex((c) => c.id === id);
          if (index !== -1) {
            store[index] = { ...store[index], ...input, updated_at: new Date().toISOString() };
            LocalStore.save();
            return store[index];
          }
        }
        console.error('Error updating campaign:', error);
        throw new Error(error.message);
      }

      return data;
    } catch (err: unknown) {
      if (isResilientFallbackError(err)) {
        const store = getMemoryCampaigns();
        const index = store.findIndex((c) => c.id === id);
        if (index !== -1) {
          store[index] = { ...store[index], ...input, updated_at: new Date().toISOString() };
          LocalStore.save();
          return store[index];
        }
      }
      throw err;
    }
  }

  /**
   * Deletes a campaign.
   */
  static async deleteCampaign(id: string, _userId: string): Promise<boolean> {
    if (!isSupabaseServerConfigured()) {
      const store = getMemoryCampaigns();
      const initialLen = store.length;
      LocalStore.setCampaigns(store.filter((c) => !(c.id === id)));
      return LocalStore.getData().campaigns.length < initialLen;
    }

    try {
      const supabase = await createClient();
      const { error } = await supabase
        .from('campaigns')
        .delete()
        .eq('id', id);

      if (error) {
        if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
          LocalStore.setCampaigns(getMemoryCampaigns().filter((c) => c.id !== id));
          return true;
        }
        console.error('Error deleting campaign:', error);
        throw new Error(error.message);
      }

      return true;
    } catch {
      LocalStore.setCampaigns(getMemoryCampaigns().filter((c) => c.id !== id));
      return true;
    }
  }
}
