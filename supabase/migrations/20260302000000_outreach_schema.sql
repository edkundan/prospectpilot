-- ==============================================================================
-- PROSPECTPILOT AI - OUTREACH MIGRATION (MILESTONE 4)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.outreach_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    user_id UUID,
    campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
    template_type TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'rejected', 'sent')),
    human_reviewer_notes TEXT,
    audit_opportunity_summary TEXT,
    personalization_tags JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    approved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_outreach_drafts_lead_id ON public.outreach_drafts(lead_id);
CREATE INDEX IF NOT EXISTS idx_outreach_drafts_campaign_id ON public.outreach_drafts(campaign_id);
CREATE INDEX IF NOT EXISTS idx_outreach_drafts_status ON public.outreach_drafts(status);
CREATE INDEX IF NOT EXISTS idx_outreach_drafts_created_at ON public.outreach_drafts(created_at DESC);

ALTER TABLE public.outreach_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view outreach drafts"
    ON public.outreach_drafts FOR SELECT
    USING (true);

CREATE POLICY "Users can insert outreach drafts"
    ON public.outreach_drafts FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Users can update outreach drafts"
    ON public.outreach_drafts FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Users can delete outreach drafts"
    ON public.outreach_drafts FOR DELETE
    USING (true);
