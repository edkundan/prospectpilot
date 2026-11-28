-- ==============================================================================
-- ProspectPilot AI - Migration: Add Email Column to Leads Table
-- ==============================================================================

ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS email TEXT;

CREATE INDEX IF NOT EXISTS idx_leads_email ON public.leads(email) WHERE email IS NOT NULL AND email <> '';
