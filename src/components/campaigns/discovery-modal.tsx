'use client';

import React, { useState, useEffect } from 'react';
import {
  Compass,
  CheckCircle2,
  AlertCircle,
  Building2,
  MapPin,
  ShieldCheck,
  Server,
  Layers,
  AlertTriangle,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Campaign, DiscoveryJobStatus } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';
import { DiscoveryProgressCard } from './discovery-progress';

interface ProviderOption {
  id: string;
  name: string;
  configured: boolean;
  isDefault: boolean;
}

interface DiscoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaign: Campaign;
  onComplete: () => void;
}

export function DiscoveryModal({
  isOpen,
  onClose,
  campaign,
  onComplete,
}: DiscoveryModalProps) {
  const [providers, setProviders] = useState<ProviderOption[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('local_system');
  const [batchCount, setBatchCount] = useState<number>(10);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [liveJob, setLiveJob] = useState<DiscoveryJobStatus | null>(null);
  const [jobResult, setJobResult] = useState<DiscoveryJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch available providers
  useEffect(() => {
    if (isOpen) {
      safeFetchJson<ProviderOption[]>('/api/discovery/providers').then((res) => {
        if (res.ok && Array.isArray(res.data)) {
          setProviders(res.data);
          const defaultProv = res.data.find((p: ProviderOption) => p.isDefault);
          if (defaultProv) setSelectedProvider(defaultProv.id);
        }
      });
    }
  }, [isOpen]);

  const handleStartDiscovery = async (overrideProviderId?: string) => {
    const provId = overrideProviderId || selectedProvider;
    if (overrideProviderId) {
      setSelectedProvider(overrideProviderId);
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
          campaignId: campaign.id,
          country: campaign.country,
          state: campaign.state,
          city: campaign.city,
          businessCategory: campaign.business_category,
          targetCount: batchCount,
          minimumScore: campaign.minimum_score,
          providerId: provId,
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
      if (finalJob.status === 'completed' && finalJob.recordsInserted > 0) {
        onComplete();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Discovery dispatch error';
      setError(msg);
    } finally {
      setIsRunning(false);
    }
  };

  const handleReset = () => {
    setJobResult(null);
    setError(null);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Lead Discovery Engine"
      description="Run automated candidate discovery, domain deduplication, and pipeline ingestion."
      maxWidth="xl"
    >
      <div className="space-y-5">
        {/* Campaign Targeting Summary */}
        <div className="rounded-lg bg-slate-900/80 p-3.5 border border-slate-800 text-xs space-y-2">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-semibold text-slate-100 flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-emerald-400" />
              {campaign.name}
            </span>
            <span className="text-slate-400 font-mono">
              Target: {campaign.target_leads} leads
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-400 text-[11px]">
            <MapPin className="h-3 w-3 text-emerald-400" />
            <span>
              {campaign.city ? `${campaign.city}, ` : ''}{campaign.state || campaign.country}
            </span>
            <span>•</span>
            <span>Category: {campaign.business_category}</span>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-950/60 border border-rose-800 p-3 text-xs text-rose-300 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Live Execution View */}
        {jobResult ? (
          <div className="rounded-xl bg-slate-950 p-4 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {jobResult.status === 'completed' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-amber-400" />
                )}
                <div>
                  <h4 className="text-xs font-semibold text-slate-100 uppercase tracking-wide">
                    {jobResult.status === 'completed'
                      ? 'Batch Discovery Succeeded'
                      : 'Discovery Notice'}
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">{jobResult.message}</p>
                </div>
              </div>
            </div>

            {/* Results Counters */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-lg bg-slate-900 p-3 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Found
                </span>
                <span className="text-xl font-bold font-mono text-slate-200">
                  {jobResult.recordsFound}
                </span>
              </div>

              <div className="rounded-lg bg-emerald-950/40 p-3 border border-emerald-800/40 text-center">
                <span className="text-[10px] text-emerald-400 uppercase tracking-wider block">
                  Ingested
                </span>
                <span className="text-xl font-bold font-mono text-emerald-300">
                  {jobResult.recordsInserted}
                </span>
              </div>

              <div className="rounded-lg bg-slate-900 p-3 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  Deduplicated
                </span>
                <span className="text-xl font-bold font-mono text-amber-300">
                  {jobResult.duplicatesSkipped}
                </span>
              </div>
            </div>

            {jobResult.errors.length > 0 && (
              <div className="rounded bg-rose-950/30 p-2.5 border border-rose-900/50 text-[11px] text-rose-300 space-y-1">
                <p className="font-semibold">Discovery Warnings:</p>
                {jobResult.errors.map((e: string, idx: number) => (
                  <p key={idx} className="font-mono text-[10px]">• {e}</p>
                ))}
              </div>
            )}

            {/* Diagnostic Box for Google Cloud 403 / Permission Denied */}
            {(jobResult.status === 'failed' || jobResult.recordsInserted === 0) &&
              (jobResult.message.includes('403') ||
                jobResult.message.includes('Permission') ||
                jobResult.message.includes('permission') ||
                jobResult.message.includes('Billing') ||
                jobResult.errors.some(
                  (e) => e.includes('403') || e.includes('permission') || e.includes('Billing')
                )) && (
                <div className="rounded-xl bg-amber-950/40 p-4 border border-amber-800/70 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-semibold text-amber-200">
                        Google Cloud Places API: Action Required
                      </h4>
                      <p className="text-[11px] text-amber-300/90 mt-1 leading-relaxed">
                        Your Google API key is configured in <code className="text-white font-mono bg-amber-950 px-1 py-0.5 rounded">.env.local</code>, but Google Cloud rejected the request with <strong className="text-white">403 PERMISSION_DENIED</strong>.
                      </p>
                      <ul className="list-disc list-inside text-[11px] text-slate-300 mt-2 space-y-1.5 pl-1">
                        <li>
                          <strong className="text-amber-300">1. Link a Billing Account:</strong> Google Cloud requires a billing account to activate Places API (Google provides $200 free monthly credit).{' '}
                          <a
                            href="https://console.cloud.google.com/project/_/billing/enable"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 underline hover:text-emerald-300 inline-flex items-center gap-1 font-medium"
                          >
                            Enable Billing in Google Cloud <ExternalLink className="h-3 w-3" />
                          </a>
                        </li>
                        <li>
                          <strong className="text-amber-300">2. Enable Places API (New):</strong> Ensure the modern Places API is turned on in your Google project.{' '}
                          <a
                            href="https://console.cloud.google.com/apis/library/places.googleapis.com"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 underline hover:text-emerald-300 inline-flex items-center gap-1 font-medium"
                          >
                            Enable Places API (New) <ExternalLink className="h-3 w-3" />
                          </a>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-amber-800/40 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-300">
                      Want to capture verified leads right now for this campaign?
                    </span>
                    <Button
                      size="sm"
                      onClick={() => handleStartDiscovery('sandbox')}
                      isLoading={isRunning}
                      className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 shadow-md font-medium"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Auto-Populate Leads (Sandbox)
                    </Button>
                  </div>
                </div>
              )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={handleReset} className="text-xs">
                Run Another Batch
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  onComplete();
                  onClose();
                }}
                className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {jobResult.recordsInserted > 0
                  ? `View ${jobResult.recordsInserted} Captured Leads`
                  : 'Close & View Campaign'}
              </Button>
            </div>
          </div>
        ) : (
          /* Configuration & Launch Form */
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2 flex items-center gap-1.5">
                <Server className="h-3.5 w-3.5 text-emerald-400" />
                Select Discovery Provider
              </label>
              <div className="space-y-2">
                {providers.map((p) => (
                  <label
                    key={p.id}
                    className={`flex items-start justify-between p-3 rounded-lg border cursor-pointer transition-all ${
                      selectedProvider === p.id
                        ? 'border-emerald-500/80 bg-emerald-950/20'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="discovery_provider"
                        value={p.id}
                        checked={selectedProvider === p.id}
                        onChange={(e) => setSelectedProvider(e.target.value)}
                        className="mt-1 accent-emerald-500 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs font-semibold text-slate-200">{p.name}</span>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {p.id === 'google_places'
                            ? 'Queries live official Google Places API (Requires active Google Cloud billing).'
                            : p.id === 'local_system'
                            ? 'Extracts live contractor data directly using your host PC connection (100% Free, Zero Google API Cost).'
                            : 'Deterministic verification dataset with realistic contractors.'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium ${
                        p.configured
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60'
                          : 'bg-amber-950 text-amber-300 border border-amber-800/60'
                      }`}
                    >
                      {p.configured ? 'Ready' : 'Requires API Key'}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-emerald-400" />
                Batch Query Volume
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

            <div className="rounded-lg bg-slate-900/40 p-3 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Strict Quality & Deduplication Guarantees
              </div>
              <p>
                Each result passes through URL domain canonicalization and is matched against your database unique index. Duplicate websites are discarded automatically.
              </p>
            </div>

            {isRunning && (
              <DiscoveryProgressCard job={liveJob} targetCount={batchCount} />
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <Button variant="outline" onClick={onClose} disabled={isRunning} className="text-xs">
                Cancel
              </Button>
              <Button
                onClick={() => handleStartDiscovery()}
                isLoading={isRunning}
                className="gap-2 text-xs shadow-md shadow-emerald-950/40"
              >
                <Compass className="h-4 w-4" />
                Execute Discovery
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
