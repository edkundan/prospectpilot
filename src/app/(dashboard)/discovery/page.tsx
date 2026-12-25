'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Server,
  Layers,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Campaign, DiscoveryJobStatus } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';
import { DiscoveryProgressCard } from '@/components/campaigns/discovery-progress';

interface ProviderOption {
  id: string;
  name: string;
  configured: boolean;
  isDefault: boolean;
}

export default function DiscoveryPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [providers, setProviders] = useState<ProviderOption[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('local_system');
  const [batchCount, setBatchCount] = useState<number>(10);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [liveJob, setLiveJob] = useState<DiscoveryJobStatus | null>(null);
  const [jobResult, setJobResult] = useState<DiscoveryJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      safeFetchJson<Campaign[]>('/api/campaigns'),
      safeFetchJson<ProviderOption[]>('/api/discovery/providers'),
    ])
      .then(([campRes, provRes]) => {
        if (campRes.ok && Array.isArray(campRes.data)) {
          setCampaigns(campRes.data);
          if (campRes.data.length > 0) {
            setSelectedCampaignId(campRes.data[0].id);
          }
        }
        if (provRes.ok && Array.isArray(provRes.data)) {
          setProviders(provRes.data);
          const def = provRes.data.find((p: ProviderOption) => p.isDefault);
          if (def) setSelectedProvider(def.id);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  }, []);

  const selectedCampaign = campaigns.find((c) => c.id === selectedCampaignId);

  const handleExecuteDiscovery = async () => {
    if (!selectedCampaign) {
      setError('Please select or create an active campaign first.');
      return;
    }

    setIsRunning(true);
    setError(null);
    setLiveJob(null);
    setJobResult(null);

    try {
      const res = await safeFetchJson<DiscoveryJobStatus>('/api/discovery/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: selectedCampaign.id,
          country: selectedCampaign.country,
          state: selectedCampaign.state,
          city: selectedCampaign.city,
          businessCategory: selectedCampaign.business_category,
          targetCount: batchCount,
          minimumScore: selectedCampaign.minimum_score,
          providerId: selectedProvider,
        }),
      });

      if (!res.ok || !res.data) {
        throw new Error(res.error || 'Discovery failed to launch');
      }

      let finalJob = res.data;
      setLiveJob(finalJob);
      const pollStart = Date.now();
      let consecutiveErrors = 0;
      while (
        (finalJob.status === 'in_progress' || finalJob.status === 'pending') &&
        Date.now() - pollStart < 600000
      ) {
        await new Promise((r) => setTimeout(r, 2000));
        const statusRes = await safeFetchJson<DiscoveryJobStatus>(
          `/api/discovery/status/${finalJob.id}`
        );
        if (statusRes.ok && statusRes.data) {
          consecutiveErrors = 0;
          finalJob = statusRes.data;
          setLiveJob(finalJob);
          if (finalJob.status === 'completed' || finalJob.status === 'failed') {
            break;
          }
        } else {
          consecutiveErrors++;
          if (consecutiveErrors >= 5) {
            throw new Error(statusRes.error || 'Lost connection to discovery job status.');
          }
        }
      }

      setJobResult(finalJob);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Discovery dispatch error';
      setError(msg);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <Compass className="h-6 w-6 text-emerald-400" />
          Lead Discovery Engine
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Automated business discovery for US HVAC contractors with domain deduplication and Supabase PostgreSQL persistence.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Launch Controls */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Discovery Parameters</CardTitle>
              <CardDescription>
                Select target campaign context, business data provider, and batch ingestion volume.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {error && (
                <div className="rounded-lg bg-rose-950/60 border border-rose-800 p-3.5 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Campaign Picker */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Target Campaign Context
                  </label>
                  <Link href="/campaigns/new" className="text-xs text-emerald-400 hover:underline">
                    + New Campaign
                  </Link>
                </div>
                {isLoading ? (
                  <div className="h-9 w-full rounded-lg bg-slate-900 border border-slate-800 animate-pulse flex items-center px-3 text-xs text-slate-500">
                    Loading campaigns...
                  </div>
                ) : campaigns.length === 0 ? (
                  <div className="p-3 rounded-lg border border-dashed border-slate-800 text-xs text-slate-400">
                    No campaigns found. Please{' '}
                    <Link href="/campaigns/new" className="text-emerald-400 underline">
                      create a campaign
                    </Link>{' '}
                    to define your geographical targeting.
                  </div>
                ) : (
                  <select
                    value={selectedCampaignId}
                    onChange={(e) => setSelectedCampaignId(e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
                  >
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — ({c.city ? `${c.city}, ` : ''}{c.state || c.country})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Provider Selection */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2 flex items-center gap-1.5">
                  <Server className="h-3.5 w-3.5 text-emerald-400" />
                  Authorized Discovery Provider
                </label>
                {isLoading ? (
                  <div className="h-24 w-full rounded-lg bg-slate-900 border border-slate-800 animate-pulse flex items-center justify-center text-xs text-slate-500">
                    Loading discovery providers...
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {providers.map((p) => (
                      <label
                        key={p.id}
                        className={`flex items-start justify-between p-3.5 rounded-lg border cursor-pointer transition-all ${
                          selectedProvider === p.id
                            ? 'border-emerald-500/80 bg-emerald-950/20'
                            : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="provider"
                            value={p.id}
                            checked={selectedProvider === p.id}
                            onChange={(e) => setSelectedProvider(e.target.value)}
                            className="mt-1 accent-emerald-500 cursor-pointer"
                          />
                          <div>
                            <span className="text-xs font-semibold text-slate-200">{p.name}</span>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {p.id === 'local_system'
                                ? 'Scrapes live Google Maps listings & crawls real websites from your PC (no API key needed).'
                                : p.id === 'google_places'
                                ? 'Queries live official Google Places business directory in US.'
                                : 'Mock dataset for isolated development testing.'}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium shrink-0 ml-2 ${
                            p.configured
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                              : 'bg-amber-950 text-amber-300 border border-amber-800/60'
                          }`}
                        >
                          {p.configured ? 'Ready' : 'Requires Key'}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Batch count */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-emerald-400" />
                  Target Batch Size
                </label>
                <select
                  value={batchCount}
                  onChange={(e) => setBatchCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
                >
                  <option value={10}>10 candidate businesses (Quick batch)</option>
                  <option value={20}>20 candidate businesses (Standard batch)</option>
                  <option value={30}>30 candidate businesses (Recommended)</option>
                  <option value={50}>50 candidate businesses (High volume)</option>
                  <option value={100}>100 candidate businesses (Full campaign fill)</option>
                </select>
              </div>

              {isRunning && (
                <DiscoveryProgressCard job={liveJob} targetCount={batchCount} />
              )}

              <div className="pt-2 border-t border-slate-800 flex justify-end">
                <Button
                  onClick={handleExecuteDiscovery}
                  isLoading={isRunning}
                  disabled={isLoading || !selectedCampaign}
                  className="gap-2 text-xs shadow-md shadow-emerald-950/40"
                >
                  <Compass className="h-4 w-4" />
                  Execute Discovery Pipeline
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Results Card */}
          {jobResult && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <CardTitle className="text-base">Discovery Pipeline Report</CardTitle>
                </div>
                <CardDescription>{jobResult.message}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-slate-900 p-3 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                      Candidates Found
                    </span>
                    <span className="text-2xl font-bold font-mono text-slate-200">
                      {jobResult.recordsFound}
                    </span>
                  </div>

                  <div className="rounded-lg bg-emerald-950/40 p-3 border border-emerald-800/40 text-center">
                    <span className="text-[10px] text-emerald-400 uppercase tracking-wider block">
                      Saved to Supabase
                    </span>
                    <span className="text-2xl font-bold font-mono text-emerald-300">
                      {jobResult.recordsInserted}
                    </span>
                  </div>

                  <div className="rounded-lg bg-slate-900 p-3 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                      Duplicates Skipped
                    </span>
                    <span className="text-2xl font-bold font-mono text-amber-300">
                      {jobResult.duplicatesSkipped}
                    </span>
                  </div>
                </div>

                {jobResult.errors && jobResult.errors.length > 0 && (
                  <div className="rounded-lg bg-rose-950/30 border border-rose-800/50 p-3 text-xs text-rose-300 space-y-1 max-h-36 overflow-y-auto">
                    <p className="font-semibold text-rose-200">Ingestion Notices ({jobResult.errors.length}):</p>
                    {jobResult.errors.map((errMsg, idx) => (
                      <p key={idx} className="font-mono text-[11px] opacity-90">
                        • {errMsg}
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <Link href={`/campaigns/${jobResult.campaignId}`}>
                    <Button variant="outline" size="sm" className="text-xs gap-1.5">
                      Inspect Campaign Pipeline <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Link href="/leads">
                    <Button size="sm" className="text-xs gap-1.5">
                      View All Leads <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Architectural Pipeline Overview */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <CardTitle className="text-sm">Standard Discovery Flow</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-xs text-slate-400">
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="h-5 w-5 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-200 shrink-0">
                    1
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200 block">Authorized Provider Query</span>
                    <span>Queries official business APIs for HVAC contractors in the specified city/state.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="h-5 w-5 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-200 shrink-0">
                    2
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200 block">URL Domain Canonicalization</span>
                    <span>Strips protocols and query parameters to generate canonical domain keys.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="h-5 w-5 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-200 shrink-0">
                    3
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200 block">Unique Index Deduplication</span>
                    <span>Checks database unique constraint so contractors are never prospected twice.</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="h-5 w-5 rounded-full bg-emerald-950 border border-emerald-700 flex items-center justify-center text-[10px] font-bold text-emerald-300 shrink-0">
                    4
                  </div>
                  <div>
                    <span className="font-semibold text-emerald-400 block">PostgreSQL Ingestion</span>
                    <span>Stores leads into Supabase with automatic activity ledger audit trail.</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Compliant with anti-scraping rules and API terms of service.</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
