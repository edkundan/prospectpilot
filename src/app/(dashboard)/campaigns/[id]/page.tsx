'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Play,
  Pause,
  Plus,
  Compass,
  CheckCircle2,
  Users,
  Building2,
  MapPin,
  FileSpreadsheet,
  Share2,
  Sparkles,
  Star,
  Mail,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScoreIndicator } from '@/components/ui/score-indicator';
import { StatusBadge } from '@/components/ui/status-badge';
import { DiscoveryModal } from '@/components/campaigns/discovery-modal';
import { LeadModal } from '@/components/leads/lead-modal';
import { ExportModal } from '@/components/leads/export-modal';
import { Campaign, CampaignStatus, Lead } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function CampaignDetailPage() {
  const routeParams = useParams();
  const id = typeof routeParams?.id === 'string' ? routeParams.id : Array.isArray(routeParams?.id) ? routeParams.id[0] : '';

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [isDiscoveryOpen, setIsDiscoveryOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [isBatchCrawling, setIsBatchCrawling] = useState(false);
  const [crawlMessage, setCrawlMessage] = useState<string | null>(null);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);

  const handleDeleteLead = async (leadId: string, businessName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to permanently delete "${businessName}"?`)) return;
    setDeletingLeadId(leadId);
    try {
      const res = await safeFetchJson(`/api/leads/${leadId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.error || 'Failed to delete lead');
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      alert(msg);
    } finally {
      setDeletingLeadId(null);
    }
  };

  const handleCopyEmail = (emailStr: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(emailStr);
    setCopiedEmail(emailStr);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const handleBatchCrawl = async () => {
    setIsBatchCrawling(true);
    setCrawlMessage('Scanning live website footers & contact pages for real contractor emails...');
    try {
      const res = await safeFetchJson<{ message?: string; updatedCount?: number }>(
        `/api/campaigns/${id}/crawl-emails`,
        { method: 'POST' }
      );
      if (!res.ok || !res.data) throw new Error(res.error || 'Failed to crawl emails');
      setCrawlMessage(res.data.message || `Crawl finished. Updated ${res.data.updatedCount || 0} leads.`);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Crawler error';
      setCrawlMessage(`Crawler error: ${msg}`);
    } finally {
      setIsBatchCrawling(false);
    }
  };

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setError(null);

      // Fetch campaign and leads concurrently safely
      const [campRes, leadsRes] = await Promise.all([
        safeFetchJson<Campaign>(`/api/campaigns/${id}`),
        safeFetchJson<{ data: Lead[] } | Lead[]>(`/api/leads?campaign_id=${id}&pageSize=100`),
      ]);

      if (!campRes.ok || !campRes.data) {
        setCampaign(null);
        setError(campRes.error || 'Campaign not found');
        return;
      }
      setCampaign(campRes.data);

      const leadsList = Array.isArray(leadsRes.data)
        ? leadsRes.data
        : (leadsRes.data && 'data' in leadsRes.data && Array.isArray(leadsRes.data.data))
        ? leadsRes.data.data
        : [];
      setLeads(leadsList);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load campaign data';
      console.error(err);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusToggle = async () => {
    if (!campaign) return;
    const newStatus: CampaignStatus = campaign.status === 'active' ? 'paused' : 'active';
    try {
      const res = await safeFetchJson(`/api/campaigns/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to update status');
      setCampaign({ ...campaign, status: newStatus });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Status update failed';
      alert(msg);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center text-sm text-slate-500 animate-pulse">
        Loading campaign intelligence...
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="space-y-4">
        <Link href="/campaigns">
          <Button variant="outline" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back to Campaigns
          </Button>
        </Link>
        <div className="rounded-xl bg-rose-950/40 border border-rose-800 p-6 text-center text-rose-300 text-sm">
          {error || 'Campaign not found'}
        </div>
      </div>
    );
  }

  const qualifiedCount = leads.filter((l) => l.lead_status === 'Qualified').length;
  const progress = Math.min(Math.round((leads.length / campaign.target_leads) * 100), 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/campaigns">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-white">{campaign.name}</h1>
              <StatusBadge status={campaign.status} size="sm" />
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-2 mt-1">
              <span className="flex items-center gap-1">
                <Building2 className="h-3 w-3 text-emerald-400" />
                {campaign.business_category}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-slate-400" />
                {campaign.city ? `${campaign.city}, ` : ''}{campaign.state || campaign.country}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleStatusToggle}
            className="text-xs gap-1.5"
          >
            {campaign.status === 'active' ? (
              <>
                <Pause className="h-3.5 w-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" /> Activate
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleBatchCrawl}
            isLoading={isBatchCrawling}
            className="text-xs gap-1.5 border-blue-800/60 bg-blue-950/20 text-blue-400 hover:bg-blue-950/40"
            title="Crawls live websites of leads to extract real mailto: emails"
          >
            <Mail className="h-3.5 w-3.5 text-blue-400" />
            {isBatchCrawling ? 'Crawling...' : 'Crawl Real Emails'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsExportModalOpen(true)}
            className="text-xs gap-1.5 border-emerald-800/60 bg-emerald-950/20 text-emerald-400 hover:bg-emerald-950/40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" /> Export (Excel)
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsDiscoveryOpen(true)}
            className="text-xs gap-1.5 border border-emerald-900/60 text-emerald-300"
          >
            <Compass className="h-3.5 w-3.5 text-emerald-400" /> Run Discovery Engine
          </Button>

          <Button
            size="sm"
            onClick={() => setIsAddLeadOpen(true)}
            className="text-xs gap-1.5 shadow-md shadow-emerald-950/40"
          >
            <Plus className="h-3.5 w-3.5" /> Add Lead
          </Button>
        </div>
      </div>

      {crawlMessage && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-950/30 p-3.5 text-xs text-blue-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <RefreshCw className={`h-4 w-4 text-blue-400 shrink-0 ${isBatchCrawling ? 'animate-spin' : ''}`} />
            <span>{crawlMessage}</span>
          </div>
          {!isBatchCrawling && (
            <button
              onClick={() => setCrawlMessage(null)}
              className="text-slate-400 hover:text-white text-xs px-2 py-0.5 rounded"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Target Progress & Specs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Leads Captured</span>
            <Users className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white">
            {leads.length}{' '}
            <span className="text-xs font-normal text-slate-500">
              / {campaign.target_leads} target
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Qualified Pipeline</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
            {qualifiedCount}
          </div>
          <p className="text-[11px] text-slate-500 mt-2">
            Meets minimum score threshold of {campaign.minimum_score}/100
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Target Market</span>
            <MapPin className="h-4 w-4 text-teal-400" />
          </div>
          <div className="mt-2 text-base font-semibold text-slate-100 truncate">
            {campaign.city ? `${campaign.city}, ` : ''}{campaign.state || campaign.country}
          </div>
          <p className="text-[11px] text-slate-500 mt-2 truncate">
            {campaign.business_category} • {campaign.country}
          </p>
        </Card>
      </div>

      {/* Leads Table for this campaign */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Campaign Leads ({leads.length})</CardTitle>
            <CardDescription>
              Prospects assigned to this geographic discovery batch.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {leads.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-800 rounded-xl">
              <Users className="mx-auto h-8 w-8 text-slate-600 mb-2" />
              <h4 className="text-sm font-medium text-slate-300">No leads in this campaign yet</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Click &quot;Run Discovery Engine&quot; to auto-discover local HVAC businesses or add manually.
              </p>
              <div className="flex items-center justify-center gap-2.5">
                <Button
                  size="sm"
                  onClick={() => setIsDiscoveryOpen(true)}
                  className="text-xs gap-1.5"
                >
                  <Compass className="h-3.5 w-3.5" /> Launch Discovery Engine
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsAddLeadOpen(true)}
                  className="text-xs gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-400" /> Add Manually
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="border-b border-slate-800 bg-slate-900/60 uppercase tracking-wider text-[11px] text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Business & Domain</th>
                    <th className="px-4 py-3">
                      <div className="flex items-center gap-1 text-emerald-400">
                        <Mail className="h-3 w-3" />
                        Email & Contact
                      </div>
                    </th>
                    <th className="px-4 py-3">
                      <div className="flex items-center gap-1 text-slate-300">
                        <Share2 className="h-3 w-3 text-blue-400" />
                        Social & Followers
                      </div>
                    </th>
                    <th className="px-4 py-3">
                      <div className="flex items-center gap-1 text-slate-300">
                        <Sparkles className="h-3 w-3 text-amber-400" />
                        Services to Pitch
                      </div>
                    </th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {leads.map((lead) => {
                    const social = lead.social_presence;
                    const services = lead.recommended_services || [];

                    return (
                      <tr key={lead.id} className="hover:bg-slate-900/40 transition-colors">
                        <td className="px-4 py-3 font-medium text-slate-100 max-w-[200px]">
                          <Link href={`/leads/${lead.id}`} className="hover:text-emerald-400 transition-colors truncate block font-semibold" title={lead.business_name}>
                            {lead.business_name}
                          </Link>
                          <div className="text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-1 mt-0.5">
                            {lead.website ? (
                              <>
                                <a
                                  href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`hover:underline flex items-center gap-1 truncate max-w-[170px] ${
                                    lead.website_status === 'down' || lead.website_status === 'invalid'
                                      ? 'text-rose-400 hover:text-rose-300'
                                      : 'text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {lead.normalized_domain || lead.website}
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                </a>
                                {(lead.website_status === 'down' || lead.website_status === 'invalid') && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/70 text-rose-300 border border-rose-800/60 text-[10px] font-sans font-medium">
                                    ● Website is not running
                                  </span>
                                )}
                              </>
                            ) : (
                              <span>—</span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 space-y-1.5 min-w-[200px]">
                          {lead.email ? (
                            <div className="flex items-center gap-1.5">
                              <a
                                href={`mailto:${lead.email}`}
                                className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:underline font-mono"
                                title={`Email ${lead.email}`}
                              >
                                <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                <span className="truncate max-w-[155px]">{lead.email}</span>
                              </a>
                              <button
                                type="button"
                                onClick={(e) => handleCopyEmail(lead.email!, e)}
                                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                                title="Copy email"
                              >
                                {copiedEmail === lead.email ? (
                                  <Check className="h-3 w-3 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          ) : lead.website ? (
                            <a
                              href={
                                lead.contact_page_url ||
                                (lead.website.startsWith('http') ? lead.website : `https://${lead.website}`)
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-700/60 hover:bg-emerald-900/50 text-[11px] font-medium transition-colors"
                              title={lead.contact_page_url ? `Open Contact Us Page: ${lead.contact_page_url}` : 'Open Contractor Website'}
                            >
                              <span>{lead.contact_page_url ? 'Contact Us Page' : 'Website Contact'}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-500 italic">No email</span>
                          )}
                          <div className="text-[11px] text-slate-400 font-normal">
                            {lead.phone || '—'} • {lead.city ? `${lead.city}, ` : ''}{lead.state || ''}
                          </div>
                        </td>

                        {/* Social Followers */}
                        <td className="px-4 py-3 min-w-[170px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {social?.facebook && (
                              <a
                                href={social.facebook.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-950/40 text-blue-300 border border-blue-900/40 hover:bg-blue-900/40 text-[10px] transition-colors"
                                title={`Facebook${social.facebook.followers ? `: ${social.facebook.followers.toLocaleString()} followers` : ''}`}
                              >
                                <span className="font-bold">f</span>
                                <span>
                                  {social.facebook.followers && social.facebook.followers > 0
                                    ? social.facebook.followers >= 1000
                                      ? `${(social.facebook.followers / 1000).toFixed(1)}k`
                                      : social.facebook.followers
                                    : 'Page'}
                                </span>
                              </a>
                            )}
                            {social?.instagram && (
                              <a
                                href={social.instagram.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-pink-950/40 text-pink-300 border border-pink-900/40 hover:bg-pink-900/40 text-[10px] transition-colors"
                                title={`Instagram${social.instagram.followers ? `: ${social.instagram.followers.toLocaleString()} followers` : ''}`}
                              >
                                <span className="font-bold">IG</span>
                                <span>
                                  {social.instagram.followers && social.instagram.followers > 0
                                    ? social.instagram.followers >= 1000
                                      ? `${(social.instagram.followers / 1000).toFixed(1)}k`
                                      : social.instagram.followers
                                    : 'Profile'}
                                </span>
                              </a>
                            )}
                            {social?.google && (social.google.rating > 0 || social.google.placeUrl) && (
                              <a
                                href={social.google.placeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/40 text-amber-300 border border-amber-900/40 hover:bg-amber-900/40 text-[10px] transition-colors"
                                title={`Google Reviews: ${social.google.rating} stars (${social.google.reviewsCount} reviews)`}
                              >
                                <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                                <span>
                                  {social.google.rating > 0
                                    ? `${social.google.rating} (${social.google.reviewsCount})`
                                    : 'Maps'}
                                </span>
                              </a>
                            )}
                          </div>
                        </td>

                        {/* Services to Pitch */}
                        <td className="px-4 py-3 max-w-[220px]">
                          <div className="space-y-1">
                            {services.slice(0, 2).map((svc, i) => (
                              <div
                                key={i}
                                className="text-[10px] truncate text-slate-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 flex items-center gap-1"
                                title={svc}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                                <span className="truncate">{svc}</span>
                              </div>
                            ))}
                            {services.length > 2 && (
                              <span className="text-[10px] text-slate-500 pl-1">
                                +{services.length - 2} more
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <ScoreIndicator score={lead.lead_score} size="sm" />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={lead.lead_status} size="sm" />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link href={`/leads/${lead.id}`}>
                              <Button variant="ghost" size="sm" className="text-xs h-7 text-emerald-400">
                                View
                              </Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => handleDeleteLead(lead.id, lead.business_name, e)}
                              disabled={deletingLeadId === lead.id}
                              className="h-7 w-7 p-0 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40"
                              title={`Delete ${lead.business_name}`}
                            >
                              {deletingLeadId === lead.id ? (
                                <RefreshCw className="h-3.5 w-3.5 animate-spin text-rose-400" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <LeadModal
        isOpen={isAddLeadOpen}
        onClose={() => setIsAddLeadOpen(false)}
        onSuccess={() => loadData()}
        defaultCampaignId={campaign.id}
        campaigns={[campaign]}
      />

      <DiscoveryModal
        isOpen={isDiscoveryOpen}
        onClose={() => setIsDiscoveryOpen(false)}
        campaign={campaign}
        onComplete={() => loadData()}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        campaignId={campaign.id}
        campaignName={campaign.name}
      />
    </div>
  );
}
