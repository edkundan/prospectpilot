'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Target,
  Plus,
  Play,
  Pause,
  Trash2,
  AlertCircle,
  Building2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { Campaign, CampaignStatus } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCampaigns = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await safeFetchJson<Campaign[]>('/api/campaigns');
      if (!res.ok) throw new Error(res.error || 'Failed to fetch campaigns');
      setCampaigns(res.data || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch campaigns';
      console.error(err);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const handleStatusToggle = async (campaign: Campaign, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const newStatus: CampaignStatus = campaign.status === 'active' ? 'paused' : 'active';
    try {
      const res = await safeFetchJson(`/api/campaigns/${campaign.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to update status');
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaign.id ? { ...c, status: newStatus } : c))
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to toggle status';
      alert(msg);
    }
  };

  const handleDelete = async (id: string, name: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!confirm(`Are you sure you want to delete campaign "${name}"? Leads will be unlinked.`)) {
      return;
    }

    try {
      const res = await safeFetchJson(`/api/campaigns/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.error || 'Failed to delete campaign');
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete campaign';
      alert(msg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Target className="h-6 w-6 text-emerald-400" />
            Target Campaigns
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Segmented lead pipelines for HVAC Contractors across US metropolitan areas.
          </p>
        </div>
        <Link href="/campaigns/new">
          <Button size="sm" className="gap-1.5 shadow-md shadow-emerald-950/40">
            <Plus className="h-4 w-4" />
            Create Campaign
          </Button>
        </Link>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-950/40 border border-rose-800/60 p-4 flex items-center gap-3 text-rose-300 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchCampaigns} className="ml-auto text-xs">
            Retry
          </Button>
        </div>
      )}

      {/* Campaigns Listing */}
      {isLoading ? (
        <div className="py-16 text-center text-sm text-slate-500 animate-pulse">
          Loading campaigns...
        </div>
      ) : campaigns.length === 0 ? (
        <Card className="text-center py-16 border-dashed">
          <Target className="mx-auto h-12 w-12 text-slate-600 mb-3" />
          <h3 className="text-base font-semibold text-slate-200">No campaigns configured yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto mt-1 mb-6">
            Create a campaign specifying your target state, city, and lead criteria to organize discovery and qualification.
          </p>
          <Link href="/campaigns/new">
            <Button size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              Create First Campaign
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {campaigns.map((camp) => {
            const leadsCount = camp.leads_count || 0;
            const progress = Math.min(Math.round((leadsCount / camp.target_leads) * 100), 100);

            return (
              <Link
                key={camp.id}
                href={`/campaigns/${camp.id}`}
                className="group block"
              >
                <Card
                  glow
                  className="h-full flex flex-col justify-between border-slate-800/80 hover:border-slate-700 transition-all bg-[#0c1322]"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="font-semibold text-slate-100 group-hover:text-emerald-400 transition-colors">
                          {camp.name}
                        </h3>
                        <p className="text-xs text-slate-400 flex items-center gap-1.5">
                          <Building2 className="h-3 w-3 text-slate-500" />
                          {camp.business_category}
                        </p>
                      </div>
                      <StatusBadge status={camp.status} size="sm" />
                    </div>

                    <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800/60 text-xs space-y-1.5">
                      <div className="flex justify-between text-slate-400">
                        <span>Target Geography:</span>
                        <span className="font-medium text-slate-200">
                          {camp.city ? `${camp.city}, ` : ''}{camp.state || camp.country}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Min. Score Threshold:</span>
                        <span className="font-medium text-emerald-400 font-mono">
                          {camp.minimum_score}/100
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Pipeline Target:</span>
                        <span className="font-mono text-slate-200 font-medium">
                          {leadsCount} / {camp.target_leads} leads ({progress}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions footer */}
                  <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-500 text-[11px]">
                      Created {new Date(camp.created_at).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => handleStatusToggle(camp, e)}
                        title={camp.status === 'active' ? 'Pause Campaign' : 'Activate Campaign'}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition-colors"
                      >
                        {camp.status === 'active' ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        onClick={(e) => handleDelete(camp.id, camp.name, e)}
                        title="Delete Campaign"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
