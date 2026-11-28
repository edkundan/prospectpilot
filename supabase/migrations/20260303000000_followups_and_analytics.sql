-- ==============================================================================
-- PROSPECTPILOT AI - FOLLOW-UPS & REPLY TRACKING MIGRATION (MILESTONE 5)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.follow_ups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    user_id UUID,
    outreach_draft_id UUID REFERENCES public.outreach_drafts(id) ON DELETE SET NULL,
    sequence_step INTEGER NOT NULL DEFAULT 1,
    title TEXT NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled', 'snoozed')),
    notes TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_follow_ups_lead_id ON public.follow_ups(lead_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_status ON public.follow_ups(status);
CREATE INDEX IF NOT EXISTS idx_follow_ups_scheduled_at ON public.follow_ups(scheduled_at);

ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view follow ups"
    ON public.follow_ups FOR SELECT
    USING (true);

CREATE POLICY "Users can insert follow ups"
    ON public.follow_ups FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Users can update follow ups"
    ON public.follow_ups FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Users can delete follow ups"
    ON public.follow_ups FOR DELETE
    USING (true);

-- ------------------------------------------------------------------------------
-- LEAD REPLIES & SENTIMENT TRACKING
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    user_id UUID,
    channel TEXT NOT NULL DEFAULT 'email',
    sentiment TEXT NOT NULL CHECK (sentiment IN ('interested', 'question', 'objection', 'not_interested', 'unsubscribe')),
    reply_text TEXT NOT NULL,
    suggested_response TEXT,
    received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_lead_replies_lead_id ON public.lead_replies(lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_replies_sentiment ON public.lead_replies(sentiment);
CREATE INDEX IF NOT EXISTS idx_lead_replies_received_at ON public.lead_replies(received_at DESC);

ALTER TABLE public.lead_replies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view lead replies"
    ON public.lead_replies FOR SELECT
    USING (true);

CREATE POLICY "Users can insert lead replies"
    ON public.lead_replies FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Users can update lead replies"
    ON public.lead_replies FOR UPDATE
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Users can delete lead replies"
    ON public.lead_replies FOR DELETE
    USING (true);
