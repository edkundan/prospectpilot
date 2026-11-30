'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  SearchCode,
  Sparkles,
  ExternalLink,
  Zap,
  Globe,
  ArrowRight,
  AlertCircle,
  TrendingUp,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScoreIndicator } from '@/components/ui/score-indicator';
import { StatusBadge } from '@/components/ui/status-badge';
import { Lead, LeadAudit, WebsiteAuditReport } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function AuditsPage() {
  const [audits, setAudits] = useState<LeadAudit[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [auditingLeadId, setAuditingLeadId] = useState<string | null>(null);

  // Quick Ad-Hoc URL Scanner state
  const [customUrl, setCustomUrl] = useState('');
  const [customBusiness, setCustomBusiness] = useState('');
  const [isScanningCustom, setIsScanningCustom] = useState(false);
  const [customReport, setCustomReport] = useState<WebsiteAuditReport | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [auditsRes, leadsRes] = await Promise.all([
        safeFetchJson<LeadAudit[]>('/api/audits?limit=25'),
        safeFetchJson<{ data: Lead[] } | Lead[]>('/api/leads?pageSize=30'),
      ]);

      if (auditsRes.ok && Array.isArray(auditsRes.data)) {
        setAudits(auditsRes.data);
      }

      if (leadsRes.ok) {
        const rawList = Array.isArray(leadsRes.data)
          ? leadsRes.data
          : (leadsRes.data && 'data' in leadsRes.data && Array.isArray(leadsRes.data.data))
          ? leadsRes.data.data
          : [];
        setLeads(rawList.filter((l: Lead) => Boolean(l.website)));
      }
    } catch (err) {
      console.error('Failed to load audits data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRunAuditForLead = async (leadId: string) => {
    try {
      setAuditingLeadId(leadId);
      const res = await safeFetchJson('/api/audits/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId }),
      });

      if (!res.ok) throw new Error(res.error || 'Audit failed');

      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Audit failed';
      alert(msg);
    } finally {
      setAuditingLeadId(null);
    }
  };

  const handleScanCustomUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrl.trim()) return;

    setIsScanningCustom(true);
    setCustomError(null);
    setCustomReport(null);

    try {
      const res = await safeFetchJson<{ report: WebsiteAuditReport }>('/api/audits/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          website: customUrl,
          businessName: customBusiness.trim() || 'HVAC Contractor',
        }),
      });

      if (!res.ok || !res.data) throw new Error(res.error || 'Ad-hoc audit failed');

      setCustomReport(res.data.report);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Scan failed';
      setCustomError(msg);
    } finally {
      setIsScanningCustom(false);
    }
  };

  // Metrics calculations
  const totalAudited = audits.length;
  const highPriorityAudits = audits.filter((a) => a.opportunity_score >= 60).length;
  const avgOpportunity =
    totalAudited > 0
      ? Math.round(audits.reduce((acc, a) => acc + a.opportunity_score, 0) / totalAudited)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <SearchCode className="h-6 w-6 text-emerald-400" />
          Website Audits & AI Opportunity Engine
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Inspect HVAC contractor websites for conversion leaks: missing 24/7 online dispatch booking, emergency callouts, mobile tap-to-call, and after-hours chat receptionists.
        </p>
      </div>

      {/* Aggregate Intelligence Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-slate-800/80 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Total Scanned Websites</span>
            <SearchCode className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white mt-2">{totalAudited}</div>
          <p className="text-[11px] text-slate-500 mt-1">Audit reports persisted in database</p>
        </Card>

        <Card className="border-slate-800/80 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">High-Opportunity Targets</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-2">
            {highPriorityAudits}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Score &ge; 60 (Highest sales conversion pitch)</p>
        </Card>

        <Card className="border-slate-800/80 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Average Opportunity Score</span>
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-300 mt-2">{avgOpportunity}/100</div>
          <p className="text-[11px] text-slate-500 mt-1">Across all discovered US HVAC sites</p>
        </Card>
      </div>

      {/* On-Demand Ad-Hoc URL Scanner */}
      <Card className="border-emerald-500/20 bg-slate-900/40">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <CardTitle className="text-sm">On-Demand HVAC Website Scanner</CardTitle>
          </div>
          <CardDescription>
            Test any contractor URL instantly to evaluate booking funnels, emergency CTAs, and mobile responsiveness.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleScanCustomUrl} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="e.g. apexairhvac.com or https://example.com"
              className="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/80 focus:outline-none"
            />
            <input
              type="text"
              value={customBusiness}
              onChange={(e) => setCustomBusiness(e.target.value)}
              placeholder="Business Name (optional)"
              className="sm:w-60 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/80 focus:outline-none"
            />
            <Button
              type="submit"
              isLoading={isScanningCustom}
              className="text-xs gap-1.5 shadow-md shadow-emerald-950/40 shrink-0"
            >
              <Zap className="h-3.5 w-3.5" /> Analyze Website
            </Button>
          </form>

          {customError && (
            <div className="rounded-lg bg-rose-950/40 border border-rose-800 p-3 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{customError}</span>
            </div>
          )}

          {customReport && (
            <div className="rounded-xl border border-emerald-500/30 bg-slate-950/60 p-4 space-y-4 mt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                    <span>{customReport.website}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 font-mono">
                      {customReport.responseTimeMs}ms
                    </span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Health Score: {customReport.websiteHealthScore}/100 • Opportunity Priority: {customReport.opportunityLevel}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                      Opportunity Score
                    </span>
                    <span className="text-xs font-semibold text-emerald-400">
                      {customReport.opportunityScore}/100
                    </span>
                  </div>
                  <ScoreIndicator score={customReport.opportunityScore} size="md" showLabel />
                </div>
              </div>

              {/* Conversion funnels checklist */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-1">Online Booking</span>
                  <span className={`font-semibold ${customReport.hasOnlineBooking ? 'text-slate-300' : 'text-emerald-400'}`}>
                    {customReport.hasOnlineBooking ? 'Detected' : 'Missing (High Opportunity)'}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-1">Mobile Tap-to-Call</span>
                  <span className={`font-semibold ${customReport.hasClickToCall ? 'text-slate-300' : 'text-emerald-400'}`}>
                    {customReport.hasClickToCall ? 'Active' : 'Missing (Opportunity)'}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-1">24/7 Emergency CTA</span>
                  <span className={`font-semibold ${customReport.hasEmergencyCta ? 'text-slate-300' : 'text-emerald-400'}`}>
                    {customReport.hasEmergencyCta ? 'Highlighted' : 'Missing (Opportunity)'}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block mb-1">AI Webchat</span>
                  <span className={`font-semibold ${customReport.hasChatWidget ? 'text-slate-300' : 'text-emerald-400'}`}>
                    {customReport.hasChatWidget ? 'Active' : 'Missing (Opportunity)'}
                  </span>
                </div>
              </div>

              {/* Agency Pitch Angles */}
              {customReport.recommendedAngles.length > 0 && (
                <div className="rounded-lg bg-emerald-950/20 border border-emerald-800/40 p-3">
                  <span className="text-xs font-semibold text-emerald-400 block mb-1">
                    AI Outreach Angles for this Contractor:
                  </span>
                  <ul className="text-xs text-slate-300 space-y-1">
                    {customReport.recommendedAngles.map((a, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-emerald-400">•</span>
                        <span>{a}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Discovered Leads Ready For Audit */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Workspace Leads Audit Queue ({leads.length})</CardTitle>
              <CardDescription>
                Execute automated audits on newly discovered HVAC contractors to calculate prospect qualification scores.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-500 animate-pulse">
              Scanning candidate websites and audit logs...
            </div>
          ) : leads.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-800 rounded-xl">
              <Globe className="mx-auto h-8 w-8 text-slate-600 mb-2" />
              <h4 className="text-sm font-semibold text-slate-300">No leads available with websites</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Discover businesses or add leads with valid website domains.
              </p>
              <Link href="/discovery">
                <Button size="sm" className="text-xs gap-1.5">
                  Launch Lead Discovery <ArrowRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {leads.map((lead) => (
                <div
                  key={lead.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-900/30 px-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-100 text-xs">{lead.business_name}</span>
                      <StatusBadge status={lead.lead_status} size="sm" />
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <a
                        href={lead.website?.startsWith('http') ? lead.website : `https://${lead.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-emerald-400 hover:underline flex items-center gap-1"
                      >
                        {lead.normalized_domain || lead.website}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <span>•</span>
                      <span>
                        {lead.city ? `${lead.city}, ` : ''}
                        {lead.state || 'US'}
                      </span>
                      <span>•</span>
                      <span className="capitalize text-slate-300">{lead.website_status}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">Opportunity</span>
                      <ScoreIndicator score={lead.lead_score} size="sm" showLabel />
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRunAuditForLead(lead.id)}
                      isLoading={auditingLeadId === lead.id}
                      className="text-xs gap-1 border-emerald-500/30 text-emerald-400 hover:bg-emerald-950/30"
                    >
                      <Sparkles className="h-3 w-3" /> Run Audit
                    </Button>

                    <Link href={`/leads/${lead.id}`}>
                      <Button variant="ghost" size="sm" className="text-xs gap-1">
                        Report <ChevronRight className="h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
