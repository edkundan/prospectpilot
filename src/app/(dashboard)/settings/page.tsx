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
  FileSpreadsheet,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { safeFetchJson } from '@/lib/utils/api-client';

const APPS_SCRIPT_CODE = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  var rows = data.rows || [];
  if (sheet.getLastRow() === 0 && data.headers) {
    sheet.appendRow(data.headers);
  }
  rows.forEach(function(row) {
    sheet.appendRow(row);
  });
  return ContentService.createTextOutput(JSON.stringify({ success: true, added: rows.length }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export default function SettingsPage() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const hasSupabaseUrl =
    Boolean(supabaseUrl) &&
    !supabaseUrl?.includes('placeholder-project') &&
    !supabaseUrl?.includes('your-project-id');

  const [googleConfigured, setGoogleConfigured] = useState<boolean>(false);
  const [sheetWebhookUrl, setSheetWebhookUrl] = useState<string>('');
  const [sheetConnected, setSheetConnected] = useState<boolean>(false);
  const [isSavingSheet, setIsSavingSheet] = useState<boolean>(false);
  const [sheetFeedback, setSheetFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedScript, setCopiedScript] = useState<boolean>(false);

  useEffect(() => {
    const savedLocal = typeof window !== 'undefined' ? localStorage.getItem('prospectpilot_gsheet_webhook') : null;
    if (savedLocal) {
      setSheetWebhookUrl(savedLocal);
      setSheetConnected(true);
      // Also restore into server runtime memory if needed
      safeFetchJson('/api/integrations/google-sheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl: savedLocal, test: false }),
      }).catch(() => {});
    }

    safeFetchJson<{ configured: boolean; webhookUrl: string | null }>('/api/integrations/google-sheets')
      .then((res) => {
        if (res.ok && res.data?.webhookUrl) {
          setSheetWebhookUrl(res.data.webhookUrl);
          setSheetConnected(res.data.configured);
        }
      })
      .catch(() => {});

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

  const handleCopyScript = () => {
    navigator.clipboard.writeText(APPS_SCRIPT_CODE);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const handleSaveAndTestSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSheet(true);
    setSheetFeedback(null);
    try {
      const trimmed = sheetWebhookUrl.trim();
      const res = await safeFetchJson<{ configured: boolean; message?: string }>(
        '/api/integrations/google-sheets',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ webhookUrl: trimmed, test: Boolean(trimmed) }),
        }
      );

      if (!res.ok) {
        throw new Error(res.error || 'Failed to connect Google Sheets');
      }

      if (trimmed) {
        localStorage.setItem('prospectpilot_gsheet_webhook', trimmed);
        setSheetConnected(true);
        setSheetFeedback({
          type: 'success',
          text: res.data?.message || 'Connected! A test row was added to your Google Sheet.',
        });
      } else {
        localStorage.removeItem('prospectpilot_gsheet_webhook');
        setSheetConnected(false);
        setSheetFeedback({ type: 'success', text: 'Google Sheets integration disconnected.' });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save Google Sheet webhook';
      setSheetFeedback({ type: 'error', text: msg });
    } finally {
      setIsSavingSheet(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-emerald-400" />
          System Settings & Integrations
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage Google Sheets direct sync, Supabase PostgreSQL connection, and discovery provider configuration.
        </p>
      </div>

      {/* Google Sheets Direct Sync */}
      <Card className="border-emerald-500/40 bg-slate-900/40 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/40">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base text-white flex items-center gap-2">
                  Google Sheets Direct Sync
                  <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800/50">
                    Auto-Push Leads
                  </span>
                </CardTitle>
                <CardDescription>
                  Automatically send newly discovered leads & 1-click sync All Leads directly into your Google Sheet.
                </CardDescription>
              </div>
            </div>

            {sheetConnected ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-950/80 text-emerald-400 border border-emerald-800/60">
                <CheckCircle2 className="h-3.5 w-3.5" /> Connected to Sheet
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                Not Connected
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSaveAndTestSheet} className="space-y-3">
            <label className="block text-xs font-medium text-slate-300">
              Google Apps Script Web App URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                value={sheetWebhookUrl}
                onChange={(e) => setSheetWebhookUrl(e.target.value)}
                className="flex-1 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/80 focus:outline-none font-mono"
              />
              <Button type="submit" size="sm" disabled={isSavingSheet} className="gap-1.5 text-xs shrink-0">
                {isSavingSheet ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Testing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Save &amp; Test Sheet
                  </>
                )}
              </Button>
            </div>
          </form>

          {sheetFeedback && (
            <div
              className={`rounded-lg p-3 text-xs flex items-center gap-2 border ${
                sheetFeedback.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                  : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
              }`}
            >
              {sheetFeedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              )}
              <span>{sheetFeedback.text}</span>
            </div>
          )}

          <div className="rounded-lg bg-slate-950/80 p-4 border border-slate-800 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-slate-200 font-semibold">
                30-Second Setup (100% Free, No API Key Needed):
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyScript}
                className="h-7 text-[11px] gap-1.5"
              >
                {copiedScript ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copiedScript ? 'Copied Script!' : 'Copy Apps Script'}
              </Button>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-400 leading-relaxed">
              <li>Open a new or existing <strong className="text-slate-200">Google Sheet</strong>.</li>
              <li>Click <strong className="text-slate-200">Extensions → Apps Script</strong>, delete existing code, and paste the script below.</li>
              <li>Click <strong className="text-slate-200">Deploy → New deployment</strong> → Select type <strong className="text-slate-200">Web app</strong>.</li>
              <li>Set <strong className="text-slate-200">Who has access</strong> to <strong className="text-emerald-400">Anyone</strong> → Deploy → Copy the Web App URL and paste it above!</li>
            </ol>
            <pre className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-emerald-300 font-mono text-[11px] overflow-x-auto select-all">
              {APPS_SCRIPT_CODE}
            </pre>
          </div>
        </CardContent>
      </Card>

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
