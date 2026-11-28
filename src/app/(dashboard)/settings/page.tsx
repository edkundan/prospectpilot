'use client';

import React, { useEffect, useState } from 'react';
import {
  Settings,
  Database,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Code2,
  Building2,
  MapPin,
  Key,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function SettingsPage() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const hasSupabaseUrl =
    Boolean(supabaseUrl) &&
    !supabaseUrl?.includes('placeholder-project') &&
    !supabaseUrl?.includes('your-project-id');

  const [googleConfigured, setGoogleConfigured] = useState<boolean>(false);

  useEffect(() => {
    fetch('/api/discovery/providers')
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          const google = json.data.find(
            (p: { id: string; configured: boolean }) => p.id === 'google_places'
          );
          if (google) setGoogleConfigured(google.configured);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-emerald-400" />
          System Settings & Integrations
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage Supabase PostgreSQL connection, Google Places/Maps API keys, and discovery provider configuration.
        </p>
      </div>

      {/* Google Maps / Places API Key Configuration Guide */}
      <Card className="border-emerald-500/40 bg-slate-900/40 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/40">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base text-white flex items-center gap-2">
                  Google Places & Maps API Integration
                  <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800/50">
                    Live Lead Discovery
                  </span>
                </CardTitle>
                <CardDescription>
                  Powers live contractor business lookups, telephone discovery, and website extraction.
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {googleConfigured ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                  <CheckCircle2 className="h-3.5 w-3.5" /> API Active & Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-950/80 text-amber-300 border border-amber-800/60">
                  <AlertTriangle className="h-3.5 w-3.5" /> Key Required in .env.local
                </span>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-slate-950/80 p-4 border border-slate-800 text-xs space-y-3">
            <div className="flex items-center gap-2 text-slate-200 font-semibold">
              <Key className="h-4 w-4 text-emerald-400" />
              Where to paste your Google Maps API Key:
            </div>
            <p className="text-slate-400 leading-relaxed">
              Open the file <code className="text-emerald-400 font-mono font-semibold">.env.local</code> in your project root folder and paste your key on the line below:
            </p>
            <pre className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-emerald-300 font-mono text-[11px] overflow-x-auto select-all">
GOOGLE_PLACES_API_KEY=AIzaSyYourActualGoogleKeyHere
GOOGLE_MAPS_API_KEY=AIzaSyYourActualGoogleKeyHere
            </pre>
          </div>

          <div className="rounded-lg bg-slate-900/60 p-4 border border-slate-800/80 text-xs space-y-2.5">
            <h4 className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              How to get your Google Maps API Key (Step-by-Step):
            </h4>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-400 pl-1">
              <li>
                Visit the{' '}
                <a
                  href="https://console.cloud.google.com/google/maps-apis"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:underline inline-flex items-center gap-1"
                >
                  Google Cloud Console Maps & Places Section <ExternalLink className="h-3 w-3" />
                </a>.
              </li>
              <li>Create or select your project.</li>
              <li>
                Click <strong className="text-slate-200">&quot;Enable APIs and Services&quot;</strong> and enable{' '}
                <strong className="text-emerald-300">&quot;Places API (New)&quot;</strong> (and &quot;Places API&quot;).
              </li>
              <li>
                Navigate to <strong className="text-slate-200">&quot;Keys &amp; Credentials&quot;</strong> &rarr; Click{' '}
                <strong className="text-slate-200">&quot;Create Credentials&quot;</strong> &rarr; Choose <strong className="text-slate-200">&quot;API Key&quot;</strong>.
              </li>
              <li>
                Copy the generated key and paste it into <code className="text-emerald-400 font-mono">.env.local</code> as shown above.
              </li>
            </ol>
          </div>
        </CardContent>
      </Card>

      {/* Supabase Connection Status */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/40">
                <Database className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Supabase PostgreSQL Connection</CardTitle>
                <CardDescription>
                  Production data store with Row Level Security and user isolation.
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {hasSupabaseUrl ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-950/80 text-amber-300 border border-amber-800/60">
                  <AlertTriangle className="h-3.5 w-3.5" /> Setup Required
                </span>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-slate-900/80 p-4 border border-slate-800 text-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
              <span className="text-slate-400 font-medium">NEXT_PUBLIC_SUPABASE_URL</span>
              <span className="font-mono text-slate-200">
                {supabaseUrl || 'Not configured (using fallback)'}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 border-t border-slate-800/60 pt-2">
              <span className="text-slate-400 font-medium">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</span>
              <span className="font-mono text-slate-200">
                {process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? '••••••••••••••••' : 'Not configured'}
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-slate-900/40 p-4 border border-slate-800/80 text-xs space-y-2">
            <h4 className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Code2 className="h-4 w-4 text-emerald-400" />
              SQL Migration Files
            </h4>
            <p className="text-slate-400">
              Run these scripts directly in the Supabase SQL Editor to provision tables, email columns, triggers, and security policies:
            </p>
            <pre className="p-2.5 rounded bg-slate-950 text-emerald-300 font-mono text-[11px] overflow-x-auto space-y-1">
              <div>supabase/migrations/20260301000000_initial_schema.sql</div>
              <div>supabase/migrations/20260302000000_outreach_schema.sql</div>
              <div>supabase/migrations/20260303000000_followups_and_analytics.sql</div>
              <div>supabase/migrations/20260304000000_add_email_to_leads.sql</div>
            </pre>
          </div>
        </CardContent>
      </Card>

      {/* Target Niche & Duplicate Prevention */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-emerald-400" />
              <CardTitle className="text-sm">Active Niche & Geographical Focus</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Target Industry:</span>
              <span className="font-semibold text-slate-200">HVAC Contractors</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800">
              <span className="text-slate-400">Target Country:</span>
              <span className="font-semibold text-slate-200">United States (US)</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-400">Primary Focus:</span>
              <span className="font-semibold text-emerald-400">Residential & Commercial</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <CardTitle className="text-sm">Duplicate Prevention & Email Hygiene</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-slate-400">
            <p>
              ProspectPilot normalizes websites into canonical root domains, stripping subdomains and query parameters.
            </p>
            <div className="rounded bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-300 border border-slate-800">
              UNIQUE INDEX: (user_id, normalized_domain)
            </div>
            <p className="text-[11px] text-slate-500">
              Protects against redundant outreach, prevents duplicate client billing, and captures verified contact emails.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
