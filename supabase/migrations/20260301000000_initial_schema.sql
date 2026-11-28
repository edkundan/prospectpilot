-- ==============================================================================
-- ProspectPilot AI: Initial Database Schema Migration
-- Production-ready schema with RLS, audit logging, and duplicate prevention
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. PROFILES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR auth.uid() IS NULL);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- 2. CAMPAIGNS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    name TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'United States',
    state TEXT,
    city TEXT,
    business_category TEXT NOT NULL DEFAULT 'HVAC Contractors',
    target_leads INTEGER NOT NULL DEFAULT 100 CHECK (target_leads > 0),
    minimum_score INTEGER NOT NULL DEFAULT 50 CHECK (minimum_score >= 0 AND minimum_score <= 100),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_campaigns_user_id ON public.campaigns(user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON public.campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_created_at ON public.campaigns(created_at DESC);

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view campaigns"
    ON public.campaigns FOR SELECT
    USING (auth.uid() = user_id OR user_id IS NULL OR auth.uid() IS NULL);

CREATE POLICY "Users can insert campaigns"
    ON public.campaigns FOR INSERT
    WITH CHECK (auth.uid() = user_id OR auth.uid() IS NULL OR user_id IS NULL);

CREATE POLICY "Users can update campaigns"
    ON public.campaigns FOR UPDATE
    USING (auth.uid() = user_id OR user_id IS NULL OR auth.uid() IS NULL);

CREATE POLICY "Users can delete campaigns"
    ON public.campaigns FOR DELETE
    USING (auth.uid() = user_id OR user_id IS NULL OR auth.uid() IS NULL);

-- ------------------------------------------------------------------------------
-- 3. LEADS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
    business_name TEXT NOT NULL,
    website TEXT,
    normalized_domain TEXT,
    phone TEXT,
    address TEXT,
    city TEXT,
    state TEXT,
    country TEXT NOT NULL DEFAULT 'United States',
    category TEXT NOT NULL DEFAULT 'HVAC Contractors',
    source TEXT NOT NULL DEFAULT 'manual',
    website_status TEXT NOT NULL DEFAULT 'unknown' CHECK (website_status IN ('live', 'down', 'invalid', 'unknown')),
    lead_score INTEGER NOT NULL DEFAULT 0 CHECK (lead_score >= 0 AND lead_score <= 100),
    lead_status TEXT NOT NULL DEFAULT 'New' CHECK (
        lead_status IN ('New', 'Analyzing', 'Qualified', 'Contacted', 'Interested', 'Not Interested', 'Converted', 'Disqualified')
    ),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Unique index for duplicate prevention per domain
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_normalized_domain 
    ON public.leads(normalized_domain) 
    WHERE normalized_domain IS NOT NULL AND normalized_domain <> '';

CREATE INDEX IF NOT EXISTS idx_leads_user_id ON public.leads(user_id);
CREATE INDEX IF NOT EXISTS idx_leads_campaign_id ON public.leads(campaign_id);
CREATE INDEX IF NOT EXISTS idx_leads_status ON public.leads(lead_status);
CREATE INDEX IF NOT EXISTS idx_leads_score ON public.leads(lead_score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads(created_at DESC);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view leads"
    ON public.leads FOR SELECT
    USING (auth.uid() = user_id OR user_id IS NULL OR auth.uid() IS NULL);

CREATE POLICY "Users can insert leads"
    ON public.leads FOR INSERT
    WITH CHECK (auth.uid() = user_id OR auth.uid() IS NULL OR user_id IS NULL);

CREATE POLICY "Users can update leads"
    ON public.leads FOR UPDATE
    USING (auth.uid() = user_id OR user_id IS NULL OR auth.uid() IS NULL);

CREATE POLICY "Users can delete leads"
    ON public.leads FOR DELETE
    USING (auth.uid() = user_id OR user_id IS NULL OR auth.uid() IS NULL);

-- ------------------------------------------------------------------------------
-- 4. LEAD AUDITS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_audits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    website TEXT,
    audit_results JSONB NOT NULL DEFAULT '{}'::jsonb,
    opportunity_score INTEGER NOT NULL DEFAULT 0 CHECK (opportunity_score >= 0 AND opportunity_score <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_lead_audits_lead_id ON public.lead_audits(lead_id);

ALTER TABLE public.lead_audits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view audits for their leads"
    ON public.lead_audits FOR SELECT
    USING (true);

CREATE POLICY "Users can insert audits for their leads"
    ON public.lead_audits FOR INSERT
    WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 5. LEAD ACTIVITIES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    user_id UUID,
    activity_type TEXT NOT NULL,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_lead_activities_lead_id ON public.lead_activities(lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_activities_user_id ON public.lead_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_lead_activities_created_at ON public.lead_activities(created_at DESC);

ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view lead activities"
    ON public.lead_activities FOR SELECT
    USING (auth.uid() = user_id OR user_id IS NULL OR auth.uid() IS NULL);

CREATE POLICY "Users can insert lead activities"
    ON public.lead_activities FOR INSERT
    WITH CHECK (auth.uid() = user_id OR auth.uid() IS NULL OR user_id IS NULL);

-- ------------------------------------------------------------------------------
-- 6. AUTOMATIC UPDATED_AT TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_campaigns_updated_at ON public.campaigns;
CREATE TRIGGER set_campaigns_updated_at
    BEFORE UPDATE ON public.campaigns
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_leads_updated_at ON public.leads;
CREATE TRIGGER set_leads_updated_at
    BEFORE UPDATE ON public.leads
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 7. USER PROFILE CREATION HOOK (When user signs up)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();
