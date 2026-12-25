'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Users,
  Search,
  Plus,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Building2,
  AlertCircle,
  RefreshCw,
  Mail,
  Copy,
  Check,
  FileSpreadsheet,
  Share2,
  Sparkles,
  Star,
  Trash2,
  CheckCircle2,
  Flag,
  MapPin,
  User,
  Pencil,
  Calendar,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScoreIndicator } from '@/components/ui/score-indicator';
import { StatusBadge } from '@/components/ui/status-badge';
import { LeadModal } from '@/components/leads/lead-modal';
import { ExportModal } from '@/components/leads/export-modal';
import { Campaign, Lead, LeadPriority } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCampaign, setSelectedCampaign] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedPriority, setSelectedPriority] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [sortBy, setSortBy] = useState<'created_at' | 'lead_score' | 'business_name'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [crawlingLeadId, setCrawlingLeadId] = useState<string | null>(null);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [successFeedback, setSuccessFeedback] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<{
    id: string;
    field: 'owner_name' | 'remark';
    value: string;
  } | null>(null);

  const handleSaveInlineField = async () => {
    if (!editingField) return;
    const { id, field, value } = editingField;
    const trimmed = value.trim();
    setEditingField(null);

    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, [field]: trimmed || null } : l))
    );

    try {
      const res = await safeFetchJson(`/api/leads/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: trimmed || null }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to save');
    } catch (err) {
      console.error('Inline update failed:', err);
      await fetchLeads();
    }
  };

  const handleSetPriority = async (leadId: string, priority: LeadPriority | null) => {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, priority } : l))
    );
    try {
      const res = await safeFetchJson(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priority }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to update priority');
    } catch (err) {
      console.error('Failed to update lead priority:', err);
      await fetchLeads();
    }
  };

  const handleSyncToGoogleSheets = async () => {
    const savedWebhook =
      typeof window !== 'undefined' ? localStorage.getItem('prospectpilot_gsheet_webhook') : null;
    setIsSyncingSheets(true);
    setError(null);
    try {
      const res = await safeFetchJson<{ syncedCount: number; message: string }>(
        '/api/leads/sync-sheets',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids: selectedLeadIds.size > 0 ? Array.from(selectedLeadIds) : undefined,
            campaign_id: selectedCampaign || undefined,
            lead_status: selectedStatus || undefined,
            search: search.trim() || undefined,
            webhookUrl: savedWebhook || undefined,
          }),
        }
      );
      if (!res.ok || !res.data) {
        throw new Error(res.error || 'Failed to sync to Google Sheets');
      }
      setSuccessFeedback(res.data.message);
      setTimeout(() => setSuccessFeedback(null), 5000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sheets sync failed';
      setError(msg);
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const handleCopyEmail = (emailStr: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(emailStr);
    setCopiedEmail(emailStr);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const handleToggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllToggle = () => {
    if (leads.length === 0) return;
    const allSelected = leads.every((l) => selectedLeadIds.has(l.id));
    if (allSelected) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(leads.map((l) => l.id)));
    }
  };

  const handleDeleteLead = async (leadId: string, businessName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to permanently delete "${businessName}"?`)) return;
    setDeletingLeadId(leadId);
    try {
      const res = await safeFetchJson(`/api/leads/${leadId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.error || 'Failed to delete lead');
      setSuccessFeedback(`Lead "${businessName}" deleted successfully`);
      setTimeout(() => setSuccessFeedback(null), 3000);
      setSelectedLeadIds((prev) => {
        const next = new Set(prev);
        next.delete(leadId);
        return next;
      });
      await fetchLeads();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      alert(msg);
    } finally {
      setDeletingLeadId(null);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedLeadIds.size === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedLeadIds.size} selected lead(s)?`)) return;
    setIsBulkDeleting(true);
    try {
      const res = await safeFetchJson<{ count?: number }>('/api/leads', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedLeadIds) }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to delete selected leads');
      setSuccessFeedback(`Successfully deleted ${selectedLeadIds.size} lead(s)`);
      setTimeout(() => setSuccessFeedback(null), 3000);
      setSelectedLeadIds(new Set());
      await fetchLeads();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Bulk delete failed';
      alert(msg);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleDeleteAllLeads = async () => {
    if (total === 0) return;
    const confirmPrompt = selectedCampaign
      ? `Are you sure you want to delete ALL ${total} leads in this campaign? This cannot be undone.`
      : `Are you sure you want to delete ALL ${total} leads in your workspace? This cannot be undone.`;
    if (!confirm(confirmPrompt)) return;
    setIsBulkDeleting(true);
    try {
      const res = await safeFetchJson('/api/leads', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true, campaign_id: selectedCampaign || undefined }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to delete all leads');
      setSuccessFeedback('All leads deleted successfully');
      setTimeout(() => setSuccessFeedback(null), 3000);
      setSelectedLeadIds(new Set());
      setPage(1);
      await fetchLeads();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete all failed';
      alert(msg);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleQuickCrawl = async (leadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCrawlingLeadId(leadId);
    setError(null);
    try {
      const res = await safeFetchJson(`/api/leads/${leadId}/crawl`, { method: 'POST' });
      if (!res.ok) {
        setError(res.error || 'Could not scan website');
        return;
      }
      await fetchLeads();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Crawl failed');
    } finally {
      setCrawlingLeadId(null);
    }
  };

  // Fetch campaigns for filter dropdown
  useEffect(() => {
    safeFetchJson<Campaign[]>('/api/campaigns').then((res) => {
      if (res.ok && Array.isArray(res.data)) {
        setCampaigns(res.data);
      }
    });
  }, []);

  const fetchLeads = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      if (search.trim()) params.set('search', search.trim());
      if (selectedCampaign) params.set('campaign_id', selectedCampaign);
      if (selectedStatus) params.set('lead_status', selectedStatus);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);

      const res = await safeFetchJson<{ data: Lead[]; total: number; totalPages: number }>(
        `/api/leads?${params.toString()}`
      );

      if (!res.ok || !res.data) throw new Error(res.error || 'Failed to fetch leads');

      setLeads(res.data.data || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.totalPages || 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching leads';
      console.error(err);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, search, selectedCampaign, selectedStatus, sortBy, sortOrder]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    const handleLeadCreated = () => fetchLeads();
    window.addEventListener('lead-created', handleLeadCreated);
    return () => window.removeEventListener('lead-created', handleLeadCreated);
  }, [fetchLeads]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLeads();
  };

  const statusOptions = [
    { label: 'All Statuses', value: '' },
    { label: 'New', value: 'New' },
    { label: 'Analyzing', value: 'Analyzing' },
    { label: 'Qualified', value: 'Qualified' },
    { label: 'Contacted', value: 'Contacted' },
    { label: 'Interested', value: 'Interested' },
    { label: 'Not Interested', value: 'Not Interested' },
    { label: 'Converted', value: 'Converted' },
    { label: 'Disqualified', value: 'Disqualified' },
  ];

  const campaignFilterOptions = [
    { label: 'All Campaigns', value: '' },
    ...campaigns.map((c) => ({ label: c.name, value: c.id })),
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-emerald-400" />
            HVAC Contractor Leads
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real prospect database with domain deduplication and qualification scores.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {selectedLeadIds.size > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDeleteSelected}
              disabled={isBulkDeleting}
              className="text-xs gap-1.5 border-rose-800/70 bg-rose-950/40 text-rose-300 hover:bg-rose-900/50 hover:text-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
              {isBulkDeleting ? 'Deleting...' : `Delete Selected (${selectedLeadIds.size})`}
            </Button>
          ) : total > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleDeleteAllLeads}
              disabled={isBulkDeleting}
              className="text-xs gap-1.5 border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-900/60 hover:bg-rose-950/20"
              title={selectedCampaign ? "Delete all leads in current campaign" : "Delete all leads in workspace"}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete All
            </Button>
          ) : null}

          <Button
            variant="outline"
            size="sm"
            onClick={fetchLeads}
            disabled={isLoading}
            className="text-xs gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSyncToGoogleSheets}
            disabled={isSyncingSheets || total === 0}
            className="text-xs gap-1.5 border-sky-800/60 bg-sky-950/20 text-sky-400 hover:bg-sky-950/40"
            title={selectedLeadIds.size > 0 ? `Push ${selectedLeadIds.size} selected lead(s) to Google Sheets` : 'Push all filtered leads directly to Google Sheets'}
          >
            <FileSpreadsheet className={`h-3.5 w-3.5 text-sky-400 ${isSyncingSheets ? 'animate-pulse' : ''}`} />
            {isSyncingSheets
              ? 'Syncing...'
              : selectedLeadIds.size > 0
              ? `Sync Selected (${selectedLeadIds.size}) to Sheet`
              : 'Sync to Google Sheets'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsExportModalOpen(true)}
            className="text-xs gap-1.5 border-emerald-800/60 bg-emerald-950/20 text-emerald-400 hover:bg-emerald-950/40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
            Export to Excel
          </Button>
          <Button
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="gap-1.5 shadow-md shadow-emerald-950/40 text-xs"
          >
            <Plus className="h-4 w-4" />
            Add Manual Lead
          </Button>
        </div>
      </div>

      {successFeedback && (
        <div className="rounded-xl bg-emerald-950/40 border border-emerald-800/60 p-3.5 flex items-center gap-2.5 text-emerald-300 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successFeedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-950/40 border border-rose-800/60 p-4 flex items-center gap-3 text-rose-300 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchLeads} className="ml-auto text-xs">
            Retry
          </Button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <Card className="p-4 bg-[#0c1322]">
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          <form onSubmit={handleSearchSubmit} className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search by business name, domain, city, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/90 pl-9 pr-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/80 focus:outline-none"
            />
          </form>

          <div>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={selectedCampaign}
              onChange={(e) => {
                setSelectedCampaign(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
            >
              {campaignFilterOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              aria-label="Filter by priority"
              value={selectedPriority}
              onChange={(e) => {
                setSelectedPriority(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
            >
              <option value="" className="bg-slate-900">All Priorities</option>
              <option value="1st" className="bg-slate-900">🔥 1st Priority</option>
              <option value="2nd" className="bg-slate-900">⚡ 2nd Priority</option>
              <option value="3rd" className="bg-slate-900">• 3rd Priority</option>
            </select>
          </div>

          <div className="relative">
            <input
              type="date"
              aria-label="Filter by generated date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              title="Filter leads generated on this date"
              className="w-full rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-2 text-xs text-slate-200 focus:border-emerald-500/80 focus:outline-none cursor-pointer [color-scheme:dark]"
            />
          </div>

          <div>
            <select
              aria-label="Leads per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
            >
              <option value={10} className="bg-slate-900">Show: 10 per page</option>
              <option value={25} className="bg-slate-900">Show: 25 per page</option>
              <option value={50} className="bg-slate-900">Show: 50 per page</option>
              <option value={100} className="bg-slate-900">Show: 100 per page</option>
              <option value={500} className="bg-slate-900">Show: 500 per page</option>
              <option value={5000} className="bg-slate-900">Show: All Leads</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Leads Table */}
      <Card className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="py-20 text-center text-xs text-slate-500 animate-pulse">
            Querying workspace database...
          </div>
        ) : leads.length === 0 ? (
          <div className="py-16 text-center border-dashed border-slate-800">
            <Building2 className="mx-auto h-10 w-10 text-slate-600 mb-2" />
            <h4 className="text-sm font-semibold text-slate-200">No leads match your filter</h4>
            <p className="text-xs text-slate-400 mt-1 mb-5 max-w-sm mx-auto">
              Register new contractors manually or clear active search criteria to view existing records.
            </p>
            <Button size="sm" onClick={() => setIsAddModalOpen(true)} className="text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              Add First Lead
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="border-b border-slate-800 bg-slate-900/80 uppercase tracking-wider text-[11px] text-slate-400 select-none">
                <tr>
                  <th className="w-10 px-3 py-3.5 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all leads on current page"
                      checked={leads.length > 0 && leads.every((l) => selectedLeadIds.has(l.id))}
                      onChange={handleSelectAllToggle}
                      className="h-3.5 w-3.5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500/20 cursor-pointer accent-emerald-500"
                    />
                  </th>
                  <th className="px-5 py-3.5">
                    <button
                      onClick={() => {
                        setSortBy('business_name');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="flex items-center gap-1.5 hover:text-slate-200 cursor-pointer"
                    >
                      Business & Domain
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <div className="flex items-center gap-1 text-emerald-400">
                      <Mail className="h-3 w-3" />
                      Email & Contact
                    </div>
                  </th>
                  <th className="px-4 py-3.5">
                    <div className="flex items-center gap-1 text-slate-300">
                      <Share2 className="h-3 w-3 text-blue-400" />
                      Social & Followers
                    </div>
                  </th>
                  <th className="px-4 py-3.5">
                    <div className="flex items-center gap-1 text-slate-300">
                      <Sparkles className="h-3 w-3 text-amber-400" />
                      Services to Pitch
                    </div>
                  </th>
                  <th className="px-4 py-3.5">
                    <div className="flex items-center gap-1 text-amber-300">
                      <AlertCircle className="h-3 w-3 text-amber-400" />
                      Remark (Issues to Fix)
                    </div>
                  </th>
                  <th className="px-4 py-3.5">
                    <button
                      onClick={() => {
                        setSortBy('lead_score');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="flex items-center gap-1.5 hover:text-slate-200 cursor-pointer"
                    >
                      Score
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <div className="flex items-center gap-1 text-rose-400">
                      <Flag className="h-3 w-3" />
                      Priority
                    </div>
                  </th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">
                    <button
                      onClick={() => {
                        setSortBy('created_at');
                        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                      }}
                      className="flex items-center gap-1.5 hover:text-slate-200 cursor-pointer"
                    >
                      <Calendar className="h-3 w-3 text-slate-400" />
                      Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {[...leads]
                  .filter((l) => !selectedPriority || l.priority === selectedPriority)
                  .filter((l) => {
                    if (!selectedDate) return true;
                    if (!l.created_at) return false;
                    const d = new Date(l.created_at);
                    const localYmd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    return localYmd === selectedDate;
                  })
                  .sort((a, b) => {
                    const rank = (p?: LeadPriority | null) =>
                      p === '1st' ? 1 : p === '2nd' ? 2 : p === '3rd' ? 3 : 4;
                    return rank(a.priority) - rank(b.priority);
                  })
                  .map((lead) => {
                  const social = lead.social_presence;
                  const services = lead.recommended_services || [];
                  const isSelected = selectedLeadIds.has(lead.id);

                  return (
                    <tr
                      key={lead.id}
                      className={`hover:bg-slate-900/50 transition-colors group ${
                        lead.priority === '1st'
                          ? 'border-l-2 border-l-rose-500 bg-rose-950/10'
                          : lead.priority === '2nd'
                          ? 'border-l-2 border-l-amber-500/70'
                          : ''
                      } ${isSelected ? 'bg-emerald-950/15' : ''}`}
                    >
                      <td className="w-10 px-3 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.business_name}`}
                          checked={isSelected}
                          onChange={(e) => handleToggleSelect(lead.id, e as unknown as React.MouseEvent)}
                          className="h-3.5 w-3.5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500/20 cursor-pointer accent-emerald-500"
                        />
                      </td>
                      <td className="px-5 py-3.5 max-w-[250px] space-y-1">
                        <div className="font-semibold text-slate-100 group-hover:text-emerald-400 transition-colors truncate">
                          <Link href={`/leads/${lead.id}`} title={lead.business_name}>
                            {lead.business_name}
                          </Link>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-1.5">
                          {lead.website ? (
                            <>
                              <a
                                href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`hover:underline flex items-center gap-1 truncate max-w-[210px] ${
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
                            <span className="text-slate-600">No domain provided</span>
                          )}
                        </div>
                        {/* Owner Name (inline editable) */}
                        <div className="text-[11px] flex items-center gap-1 text-slate-300" onClick={(e) => e.stopPropagation()}>
                          <User className="h-3 w-3 text-slate-500 shrink-0" />
                          {editingField?.id === lead.id && editingField.field === 'owner_name' ? (
                            <input
                              type="text"
                              autoFocus
                              value={editingField.value}
                              onChange={(e) => setEditingField({ ...editingField, value: e.target.value })}
                              onBlur={handleSaveInlineField}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveInlineField();
                                if (e.key === 'Escape') setEditingField(null);
                              }}
                              placeholder="Enter owner name..."
                              className="w-36 rounded border border-emerald-500/70 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-100 focus:outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setEditingField({
                                  id: lead.id,
                                  field: 'owner_name',
                                  value: lead.owner_name || '',
                                })
                              }
                              className="inline-flex items-center gap-1 text-left hover:text-emerald-300 transition-colors group/owner"
                              title="Click to add or edit Owner Name"
                            >
                              <span className={lead.owner_name ? 'text-slate-200 font-medium' : 'text-slate-500 italic'}>
                                {lead.owner_name ? `Owner: ${lead.owner_name}` : '+ Add Owner'}
                              </span>
                              <Pencil className="h-2.5 w-2.5 opacity-0 group-hover/owner:opacity-100 text-slate-400" />
                            </button>
                          )}
                        </div>
                        {/* Proper Address */}
                        <div
                          className="text-[10px] text-slate-400 flex items-start gap-1 leading-snug"
                          title={lead.address || `${lead.city || ''}, ${lead.state || ''} ${lead.country}`}
                        >
                          <MapPin className="h-3 w-3 text-slate-500 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">
                            {lead.address ||
                              [lead.city, lead.state, lead.country].filter(Boolean).join(', ')}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 space-y-1.5 min-w-[210px]">
                        {lead.email ? (
                          <div className="flex items-center gap-1.5 group/email">
                            <a
                              href={`mailto:${lead.email}`}
                              className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:underline font-mono"
                              title={`Send email to ${lead.email}`}
                            >
                              <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              <span className="truncate max-w-[165px]">{lead.email}</span>
                            </a>
                            <button
                              type="button"
                              onClick={(e) => handleCopyEmail(lead.email!, e)}
                              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                              title="Copy email to clipboard"
                            >
                              {copiedEmail === lead.email ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                            {lead.website && (
                              <button
                                type="button"
                                onClick={(e) => handleQuickCrawl(lead.id, e)}
                                disabled={crawlingLeadId === lead.id}
                                className="p-1 rounded hover:bg-slate-800 text-slate-500 hover:text-blue-400 transition-colors"
                                title="Re-scan contractor website for real email"
                              >
                                <RefreshCw
                                  className={`h-2.5 w-2.5 ${
                                    crawlingLeadId === lead.id ? 'animate-spin text-blue-400' : ''
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                        ) : lead.website ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={
                                lead.contact_page_url ||
                                (lead.website.startsWith('http') ? lead.website : `https://${lead.website}`)
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-700/60 hover:bg-emerald-900/50 text-[11px] font-medium transition-colors"
                              title={lead.contact_page_url ? `Open Contact Us Page: ${lead.contact_page_url}` : 'Open Contractor Website'}
                            >
                              <span>{lead.contact_page_url ? 'Contact Us Page' : 'Website Contact'}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <button
                              type="button"
                              onClick={(e) => handleQuickCrawl(lead.id, e)}
                              disabled={crawlingLeadId === lead.id}
                              className="inline-flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 hover:underline"
                              title="Re-scan contractor's live website for email"
                            >
                              <RefreshCw
                                className={`h-2.5 w-2.5 ${
                                  crawlingLeadId === lead.id ? 'animate-spin text-blue-400' : ''
                                }`}
                              />
                              {crawlingLeadId === lead.id ? 'Scanning...' : 'Scan'}
                            </button>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500 italic">No email on file</div>
                        )}
                        <div className="text-[11px] text-slate-400 font-normal">
                          {lead.phone || '—'}
                        </div>
                      </td>

                      {/* Social Media Presence & Followers */}
                      <td className="px-4 py-3.5 min-w-[190px]">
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
                          {social?.linkedin && (
                            <a
                              href={social.linkedin.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/40 text-sky-300 border border-sky-900/40 hover:bg-sky-900/40 text-[10px] transition-colors"
                              title={`LinkedIn: ${social.linkedin.followers} followers`}
                            >
                              <span className="font-bold">in</span>
                              <span>{social.linkedin.followers || 'Biz'}</span>
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Services We Can Pitch */}
                      <td className="px-4 py-3.5 max-w-[240px]">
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
                              +{services.length - 2} more services
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Remark (Issues to Fix - inline editable) */}
                      <td className="px-4 py-3.5 max-w-[230px]" onClick={(e) => e.stopPropagation()}>
                        {editingField?.id === lead.id && editingField.field === 'remark' ? (
                          <textarea
                            autoFocus
                            rows={2}
                            value={editingField.value}
                            onChange={(e) => setEditingField({ ...editingField, value: e.target.value })}
                            onBlur={handleSaveInlineField}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSaveInlineField();
                              }
                              if (e.key === 'Escape') setEditingField(null);
                            }}
                            placeholder="Write client issues to fix..."
                            className="w-full rounded border border-amber-500/70 bg-slate-900 px-2 py-1 text-[11px] text-slate-100 focus:outline-none resize-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingField({
                                id: lead.id,
                                field: 'remark',
                                value: lead.remark || '',
                              })
                            }
                            className="w-full text-left group/remark rounded p-1 -m-1 hover:bg-slate-900/80 transition-colors"
                            title="Click to edit Remark (client issues to fix)"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <span className="text-[11px] text-amber-200/90 leading-snug line-clamp-2">
                                {lead.remark || 'Add remark...'}
                              </span>
                              <Pencil className="h-3 w-3 shrink-0 opacity-0 group-hover/remark:opacity-100 text-amber-400 mt-0.5" />
                            </div>
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <ScoreIndicator score={lead.lead_score} size="sm" showLabel />
                      </td>

                      <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`Set priority for ${lead.business_name}`}
                          value={lead.priority || ''}
                          onChange={(e) => {
                            const val = e.target.value as LeadPriority | '';
                            handleSetPriority(lead.id, val ? val : null);
                          }}
                          className={`rounded-md border px-2 py-1 text-[11px] font-medium focus:outline-none cursor-pointer transition-colors ${
                            lead.priority === '1st'
                              ? 'border-rose-700/70 bg-rose-950/60 text-rose-300'
                              : lead.priority === '2nd'
                              ? 'border-amber-700/60 bg-amber-950/50 text-amber-300'
                              : lead.priority === '3rd'
                              ? 'border-sky-700/60 bg-sky-950/50 text-sky-300'
                              : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          <option value="" className="bg-slate-900 text-slate-300">Normal</option>
                          <option value="1st" className="bg-slate-900 text-rose-300">🔥 1st Priority</option>
                          <option value="2nd" className="bg-slate-900 text-amber-300">⚡ 2nd Priority</option>
                          <option value="3rd" className="bg-slate-900 text-sky-300">• 3rd Priority</option>
                        </select>
                      </td>

                      <td className="px-4 py-3.5">
                        <StatusBadge status={lead.lead_status} size="sm" />
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {lead.created_at ? (
                          <div className="text-[11px] text-slate-300 font-mono">
                            <div>
                              {new Date(lead.created_at).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {new Date(lead.created_at).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-500">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={`/leads/${lead.id}`}>
                            <Button variant="outline" size="sm" className="h-7 text-xs text-slate-300 hover:text-emerald-300">
                              Inspect
                            </Button>
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => handleDeleteLead(lead.id, lead.business_name, e)}
                            disabled={deletingLeadId === lead.id}
                            className="h-7 w-7 p-0 text-slate-400 hover:text-rose-400 hover:border-rose-800/60 hover:bg-rose-950/40"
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

        {/* Pagination footer */}
        {total > 0 && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-800 bg-slate-900/60 text-xs text-slate-400">
            <div>
              Showing <span className="text-slate-200 font-mono">{(page - 1) * pageSize + 1}</span> to{' '}
              <span className="text-slate-200 font-mono">{Math.min(page * pageSize, total)}</span> of{' '}
              <span className="text-slate-200 font-mono font-medium">{total}</span> leads
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page <= 1}
                className="h-7 px-2.5 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Previous
              </Button>
              <span className="text-xs font-mono text-slate-300 px-2">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page >= totalPages}
                className="h-7 px-2.5 text-xs"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <LeadModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => fetchLeads()}
        campaigns={campaigns}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
      />
    </div>
  );
}
