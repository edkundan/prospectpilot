'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  CheckCircle2,
  Target,
  Clock,
  Sparkles,
  ArrowRight,
  PlusCircle,
  Building2,
  Activity,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScoreIndicator } from '@/components/ui/score-indicator';
import { StatusBadge } from '@/components/ui/status-badge';
import { DashboardMetrics } from '@/types';

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch('/api/dashboard/metrics');
      if (!res.ok) {
        throw new Error(`Failed to load metrics (HTTP ${res.status})`);
      }
      const json = await res.json();
      if (!json.success || !json.data) {
        throw new Error(json.error || 'Invalid metrics response');
      }
      setMetrics(json.data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching dashboard metrics';
      console.warn('Dashboard metrics fetch warning:', msg);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();

    const handleLeadCreated = () => fetchMetrics();
    window.addEventListener('lead-created', handleLeadCreated);
    return () => window.removeEventListener('lead-created', handleLeadCreated);
  }, []);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            Intelligence Overview
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time acquisition metrics, qualified pipeline, and target campaign tracking.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/campaigns/new">
            <Button size="sm" className="gap-1.5 shadow-md shadow-emerald-950/40">
              <Sparkles className="h-4 w-4" />
              Launch Discovery Campaign
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-950/40 border border-rose-800/60 p-4 flex items-center gap-3 text-rose-300 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchMetrics} className="ml-auto text-xs">
            Retry
          </Button>
        </div>
      )}

      {/* KPI Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Leads */}
        <Card glow className="relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Leads
            </span>
            <div className="p-2 rounded-lg bg-slate-800/80 text-emerald-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-white tracking-tight font-mono">
              {isLoading ? '...' : metrics?.totalLeads ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">Verified local HVAC contractors</p>
          </div>
        </Card>

        {/* Qualified Leads */}
        <Card glow className="relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Qualified Leads
            </span>
            <div className="p-2 rounded-lg bg-emerald-950/80 text-emerald-300 border border-emerald-800/30">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-emerald-400 tracking-tight font-mono">
              {isLoading ? '...' : metrics?.qualifiedLeads ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">Scored & validated opportunities</p>
          </div>
        </Card>

        {/* Active Campaigns */}
        <Card glow className="relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Active Campaigns
            </span>
            <div className="p-2 rounded-lg bg-slate-800/80 text-teal-400">
              <Target className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-white tracking-tight font-mono">
              {isLoading ? '...' : metrics?.activeCampaigns ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">Geotargeted discovery filters</p>
          </div>
        </Card>

        {/* Leads Awaiting Review */}
        <Card glow className="relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Awaiting Review
            </span>
            <div className="p-2 rounded-lg bg-amber-950/60 text-amber-300 border border-amber-800/30">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-amber-300 tracking-tight font-mono">
              {isLoading ? '...' : metrics?.leadsAwaitingReview ?? 0}
            </div>
            <p className="text-xs text-slate-400 mt-1">Newly ingested prospects</p>
          </div>
        </Card>
      </div>

      {/* Main Grid: Recent Campaigns & Recent Leads */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Campaigns */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Campaigns</CardTitle>
              <CardDescription>Targeted outreach and discovery sweeps</CardDescription>
            </div>
            <Link href="/campaigns">
              <Button variant="ghost" size="sm" className="text-xs gap-1 text-emerald-400 hover:text-emerald-300">
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-500 animate-pulse">
                Loading campaigns...
              </div>
            ) : !metrics?.recentCampaigns || metrics.recentCampaigns.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center">
                <Target className="mx-auto h-8 w-8 text-slate-600 mb-2" />
                <h4 className="text-sm font-medium text-slate-300">No campaigns created yet</h4>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Define your first target market and lead parameters.
                </p>
                <Link href="/campaigns/new">
                  <Button size="sm" variant="outline" className="text-xs gap-1.5">
                    <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />
                    Create HVAC Campaign
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {metrics.recentCampaigns.map((camp) => (
                  <Link
                    key={camp.id}
                    href={`/campaigns/${camp.id}`}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-800/80 bg-slate-900/40 hover:bg-slate-900/80 transition-all hover:border-slate-700"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-100">{camp.name}</span>
                        <StatusBadge status={camp.status} size="sm" />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {camp.city ? `${camp.city}, ` : ''}{camp.state || camp.country} • Target: {camp.target_leads} leads
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-500" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Leads */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Leads</CardTitle>
              <CardDescription>Latest prospect profiles in your workspace</CardDescription>
            </div>
            <Link href="/leads">
              <Button variant="ghost" size="sm" className="text-xs gap-1 text-emerald-400 hover:text-emerald-300">
                View All <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-500 animate-pulse">
                Loading leads...
              </div>
            ) : !metrics?.recentLeads || metrics.recentLeads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center">
                <Building2 className="mx-auto h-8 w-8 text-slate-600 mb-2" />
                <h4 className="text-sm font-medium text-slate-300">No leads recorded yet</h4>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Use the Lead Discovery Engine or register businesses manually.
                </p>
                <Link href="/leads">
                  <Button size="sm" variant="outline" className="text-xs gap-1.5">
                    <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />
                    Add First Lead
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {metrics.recentLeads.map((lead) => (
                  <Link
                    key={lead.id}
                    href={`/leads/${lead.id}`}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-800/80 bg-slate-900/40 hover:bg-slate-900/80 transition-all hover:border-slate-700"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-100">{lead.business_name}</span>
                        <StatusBadge status={lead.lead_status} size="sm" />
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <span>{lead.city || lead.state || 'US'}</span>
                        {lead.website && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[150px] text-slate-400 font-mono">
                              {lead.normalized_domain || lead.website}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <ScoreIndicator score={lead.lead_score} size="sm" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Discovery Activity & Engine Telemetry */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                Lead Discovery Activity & Audit Log
              </CardTitle>
              <CardDescription>
                Auditable event ledger tracking ingestions, duplicate checks, and status shifts.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-6 text-center text-xs text-slate-500 animate-pulse">
              Loading activity history...
            </div>
          ) : !metrics?.recentActivities || metrics.recentActivities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800/80 p-6 text-center text-xs text-slate-500">
              No recent discovery events recorded. Ingest leads or launch a campaign to begin logging.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {metrics.recentActivities.map((act) => (
                <div key={act.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span className="text-slate-200 font-medium">{act.description}</span>
                  </div>
                  <span className="text-slate-500 font-mono text-[11px]">
                    {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
