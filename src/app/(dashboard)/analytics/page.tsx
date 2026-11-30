'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  TrendingUp,
  Send,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ThumbsDown,
  RefreshCw,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AnalyticsData } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await safeFetchJson<AnalyticsData>('/api/analytics');
      if (res.ok && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-emerald-400" />
            Agency Campaign & Funnel Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Genuine end-to-end pipeline intelligence: discovery coverage, audit qualification, outreach engagement, and conversion ROI.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchAnalytics}
          className="text-xs gap-1.5 border-slate-800 self-start sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Data
        </Button>
      </div>

      {isLoading || !data ? (
        <div className="py-24 text-center text-xs text-slate-500 animate-pulse">
          Computing real-time pipeline analytics from database...
        </div>
      ) : (
        <>
          {/* Top KPI Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <Card className="border-slate-800/80 bg-slate-900/60 p-4">
              <span className="text-[11px] font-medium text-slate-400 block">Audit Coverage</span>
              <span className="text-2xl font-bold font-mono text-white mt-1 block">
                {data.auditCoverageRate}%
              </span>
              <span className="text-[10px] text-slate-500">
                {data.auditedLeads} of {data.totalLeads} inspected
              </span>
            </Card>

            <Card className="border-slate-800/80 bg-slate-900/60 p-4">
              <span className="text-[11px] font-medium text-slate-400 block">Qualification Rate</span>
              <span className="text-2xl font-bold font-mono text-emerald-400 mt-1 block">
                {data.qualificationRate}%
              </span>
              <span className="text-[10px] text-slate-500">
                {data.qualifiedLeads} meet minimum score
              </span>
            </Card>

            <Card className="border-slate-800/80 bg-slate-900/60 p-4">
              <span className="text-[11px] font-medium text-slate-400 block">Outreach Rate</span>
              <span className="text-2xl font-bold font-mono text-teal-400 mt-1 block">
                {data.contactRate}%
              </span>
              <span className="text-[10px] text-slate-500">
                {data.contactedLeads} contacted prospects
              </span>
            </Card>

            <Card className="border-slate-800/80 bg-slate-900/60 p-4">
              <span className="text-[11px] font-medium text-slate-400 block">Response Rate</span>
              <span className="text-2xl font-bold font-mono text-amber-300 mt-1 block">
                {data.responseRate}%
              </span>
              <span className="text-[10px] text-slate-500">
                {data.interestedLeads} positive responses
              </span>
            </Card>

            <Card className="border-emerald-500/30 bg-emerald-950/20 p-4 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-medium text-emerald-400 block">Converted Clients</span>
              <span className="text-2xl font-bold font-mono text-emerald-300 mt-1 block">
                {data.convertedLeads}
              </span>
              <span className="text-[10px] text-slate-400">
                {data.conversionRate}% overall win rate
              </span>
            </Card>
          </div>

          {/* Full Pipeline Funnel Visualization */}
          <Card className="border-slate-800/80 bg-slate-900/40">
            <CardHeader>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-400" />
                <CardTitle className="text-base">End-to-End Prospecting Funnel</CardTitle>
              </div>
              <CardDescription>
                Progression of HVAC contractors through discovery, deep website audit, outreach, and engagement.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {data.funnelStages.map((st, idx) => (
                  <div key={st.stage} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-slate-200 flex items-center gap-2">
                        <span className="h-5 w-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-mono text-slate-400">
                          {idx + 1}
                        </span>
                        {st.stage}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-slate-300">{st.count} prospects</span>
                        <span className="font-mono font-bold text-emerald-400 w-12 text-right">
                          {st.percentage}%
                        </span>
                      </div>
                    </div>
                    {/* Visual Progress Bar */}
                    <div className="h-2.5 w-full bg-slate-800/80 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(4, st.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Opportunity Priority & Reply Sentiment Grids */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Opportunity Priority Distribution */}
            <Card className="border-slate-800/80">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  <CardTitle className="text-base">Website Opportunity Distribution</CardTitle>
                </div>
                <CardDescription>
                  Contractor breakdown categorized by conversion gap urgency and pitch value.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3 rounded-lg border border-rose-900/40 bg-rose-950/20 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-rose-300 block">Critical Opportunity (75–100)</span>
                    <span className="text-[11px] text-slate-400">Missing online booking + mobile tap-to-call</span>
                  </div>
                  <span className="text-xl font-bold font-mono text-rose-300">
                    {data.opportunityPriorityDistribution.critical}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-amber-900/40 bg-amber-950/20 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-amber-300 block">High Opportunity (55–74)</span>
                    <span className="text-[11px] text-slate-400">Missing 24/7 emergency dispatch or chat</span>
                  </div>
                  <span className="text-xl font-bold font-mono text-amber-300">
                    {data.opportunityPriorityDistribution.high}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-teal-900/40 bg-teal-950/20 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-teal-300 block">Medium Opportunity (35–54)</span>
                    <span className="text-[11px] text-slate-400">Active booking but missing financing / reviews</span>
                  </div>
                  <span className="text-xl font-bold font-mono text-teal-300">
                    {data.opportunityPriorityDistribution.medium}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/40 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-300 block">Low Opportunity (&lt;35)</span>
                    <span className="text-[11px] text-slate-400">Fully optimized modern HVAC site</span>
                  </div>
                  <span className="text-xl font-bold font-mono text-slate-400">
                    {data.opportunityPriorityDistribution.low}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Inbound Reply Sentiment Breakdown */}
            <Card className="border-slate-800/80">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-teal-400" />
                  <CardTitle className="text-base">Prospect Response Sentiment</CardTitle>
                </div>
                <CardDescription>
                  Classification of incoming replies from HVAC business owners.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3 rounded-lg border border-emerald-900/40 bg-emerald-950/20 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <div>
                      <span className="font-semibold text-emerald-300 block">Interested / Demo Requested</span>
                      <span className="text-[11px] text-slate-400">Ready for discovery call or video walkthrough</span>
                    </div>
                  </div>
                  <span className="text-xl font-bold font-mono text-emerald-300">
                    {data.sentimentDistribution.interested}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-teal-900/40 bg-teal-950/20 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-teal-400 shrink-0" />
                    <div>
                      <span className="font-semibold text-teal-300 block">Questions & Pricing Inquiry</span>
                      <span className="text-[11px] text-slate-400">Asking about turnaround, tech stack, or cost</span>
                    </div>
                  </div>
                  <span className="text-xl font-bold font-mono text-teal-300">
                    {data.sentimentDistribution.question}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-amber-900/40 bg-amber-950/20 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
                    <div>
                      <span className="font-semibold text-amber-300 block">Timing / Busy Objections</span>
                      <span className="text-[11px] text-slate-400">Seasonally busy, follow up before summer/winter</span>
                    </div>
                  </div>
                  <span className="text-xl font-bold font-mono text-amber-300">
                    {data.sentimentDistribution.objection}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-slate-800 bg-slate-900/40 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <ThumbsDown className="h-4 w-4 text-slate-500 shrink-0" />
                    <div>
                      <span className="font-semibold text-slate-300 block">Not Interested / Unsubscribed</span>
                      <span className="text-[11px] text-slate-400">Automatically archived and removed from sequences</span>
                    </div>
                  </div>
                  <span className="text-xl font-bold font-mono text-slate-400">
                    {data.sentimentDistribution.not_interested + data.sentimentDistribution.unsubscribe}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Campaign Performance Matrix */}
          <Card className="border-slate-800/80">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Campaign Performance Comparison</CardTitle>
                  <CardDescription>
                    Performance across individual geographical and niche campaigns.
                  </CardDescription>
                </div>
                <Link href="/campaigns">
                  <Button variant="outline" size="sm" className="text-xs gap-1 border-slate-800">
                    Manage Campaigns <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {data.campaignPerformance.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No active campaigns available for comparative benchmarking.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="pb-3 font-semibold">Campaign Name</th>
                        <th className="pb-3 font-semibold">Discovered Leads</th>
                        <th className="pb-3 font-semibold">Qualified</th>
                        <th className="pb-3 font-semibold">Contacted</th>
                        <th className="pb-3 font-semibold">Converted</th>
                        <th className="pb-3 font-semibold text-right">Win Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {data.campaignPerformance.map((c) => (
                        <tr key={c.id} className="text-slate-200">
                          <td className="py-3 font-sans font-medium text-white">{c.name}</td>
                          <td className="py-3">{c.totalLeads}</td>
                          <td className="py-3 text-emerald-400">{c.qualifiedLeads}</td>
                          <td className="py-3 text-teal-400">{c.contactedLeads}</td>
                          <td className="py-3 text-emerald-300 font-bold">{c.convertedLeads}</td>
                          <td className="py-3 text-right text-emerald-400 font-bold">
                            {c.conversionRate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
