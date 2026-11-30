'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Send,
  Sparkles,
  CheckCircle2,
  XCircle,
  Copy,
  Clock,
  Check,
  Trash2,
  ExternalLink,
  Filter,
  Plus,
  RefreshCw,
  Zap,
  Mail,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { OutreachDraft, OutreachStatus, OutreachTemplateType, Lead } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function OutreachPage() {
  const [drafts, setDrafts] = useState<OutreachDraft[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<OutreachStatus | 'all'>('all');
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);

  // Editable draft states for the active draft in view
  const [editingSubject, setEditingSubject] = useState('');
  const [editingBody, setEditingBody] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  // New Draft Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<OutreachTemplateType>('after_hours_booking');
  const [senderName, setSenderName] = useState('Alex Turner');
  const [agencyName, setAgencyName] = useState('Apex Digital Growth');
  const [isGenerating, setIsGenerating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      const url = filterStatus === 'all' ? '/api/outreach' : `/api/outreach?status=${filterStatus}`;
      const [draftsRes, leadsRes] = await Promise.all([
        safeFetchJson<OutreachDraft[]>(url),
        safeFetchJson<{ data: Lead[] } | Lead[]>('/api/leads?pageSize=50'),
      ]);

      if (draftsRes.ok && Array.isArray(draftsRes.data)) {
        setDrafts(draftsRes.data);
        if (draftsRes.data.length > 0) {
          // If none selected or current selection missing, select the first draft
          if (!selectedDraftId || !draftsRes.data.some((d: OutreachDraft) => d.id === selectedDraftId)) {
            const first = draftsRes.data[0];
            setSelectedDraftId(first.id);
            setEditingSubject(first.subject);
            setEditingBody(first.body);
            setReviewerNotes(first.human_reviewer_notes || '');
          }
        }
      }

      if (leadsRes.ok) {
        const rawList = Array.isArray(leadsRes.data)
          ? leadsRes.data
          : (leadsRes.data && 'data' in leadsRes.data && Array.isArray(leadsRes.data.data))
          ? leadsRes.data.data
          : [];
        setLeads(rawList);
        if (rawList.length > 0 && !selectedLeadId) {
          setSelectedLeadId(rawList[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load outreach data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [filterStatus, selectedDraftId, selectedLeadId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // When selected draft changes, sync editor state
  const selectedDraft = drafts.find((d) => d.id === selectedDraftId) || null;

  const handleSelectDraft = (draft: OutreachDraft) => {
    setSelectedDraftId(draft.id);
    setEditingSubject(draft.subject);
    setEditingBody(draft.body);
    setReviewerNotes(draft.human_reviewer_notes || '');
    setCopied(false);
  };

  const handleStatusUpdate = async (newStatus: OutreachStatus) => {
    if (!selectedDraft) return;
    setIsSaving(true);
    try {
      const res = await safeFetchJson(`/api/outreach/${selectedDraft.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: editingSubject,
          body: editingBody,
          status: newStatus,
          human_reviewer_notes: reviewerNotes,
        }),
      });

      if (!res.ok) throw new Error(res.error || 'Failed to update draft');

      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Update failed';
      alert(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    if (!confirm('Are you sure you want to delete this outreach draft?')) return;
    try {
      const res = await safeFetchJson(`/api/outreach/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.error || 'Delete failed');
      if (selectedDraftId === id) setSelectedDraftId(null);
      await fetchData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      alert(msg);
    }
  };

  const handleCopyToClipboard = () => {
    if (!selectedDraft) return;
    const fullEmail = `Subject: ${editingSubject}\n\n${editingBody}`;
    navigator.clipboard.writeText(fullEmail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId) return;

    setIsGenerating(true);
    setModalError(null);

    try {
      const res = await safeFetchJson<OutreachDraft>('/api/outreach/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: selectedLeadId,
          templateType: selectedTemplate,
          senderName,
          agencyName,
        }),
      });

      if (!res.ok || !res.data) throw new Error(res.error || 'Failed to generate draft');

      setIsModalOpen(false);
      await fetchData();
      if (res.data.id) {
        setSelectedDraftId(res.data.id);
        setEditingSubject(res.data.subject);
        setEditingBody(res.data.body);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Generation failed';
      setModalError(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  // Metrics
  const pendingCount = drafts.filter((d) => d.status === 'draft').length;
  const approvedCount = drafts.filter((d) => d.status === 'approved').length;
  const sentCount = drafts.filter((d) => d.status === 'sent').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Send className="h-6 w-6 text-emerald-400" />
            Personalized Outreach & Review Hub
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Human-in-the-loop cold outreach tailored to each HVAC contractor&apos;s verified website audit findings.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            className="text-xs gap-1.5 border-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setIsModalOpen(true)}
            className="text-xs gap-1.5 shadow-md shadow-emerald-950/40"
          >
            <Plus className="h-4 w-4" /> Generate New Outreach
          </Button>
        </div>
      </div>

      {/* Overview Stat Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border-slate-800/80 bg-slate-900/60 p-4">
          <span className="text-[11px] font-medium text-slate-400 block">Total Generated</span>
          <span className="text-2xl font-bold font-mono text-white mt-1 block">{drafts.length}</span>
          <span className="text-[10px] text-slate-500">Drafts across all campaigns</span>
        </Card>

        <Card className="border-amber-500/20 bg-amber-950/10 p-4">
          <span className="text-[11px] font-medium text-amber-400 block flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> Pending Review
          </span>
          <span className="text-2xl font-bold font-mono text-amber-300 mt-1 block">{pendingCount}</span>
          <span className="text-[10px] text-slate-500">Awaiting human sign-off</span>
        </Card>

        <Card className="border-emerald-500/20 bg-emerald-950/10 p-4">
          <span className="text-[11px] font-medium text-emerald-400 block flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" /> Approved & Ready
          </span>
          <span className="text-2xl font-bold font-mono text-emerald-300 mt-1 block">{approvedCount}</span>
          <span className="text-[10px] text-slate-500">Ready for rep dispatch</span>
        </Card>

        <Card className="border-slate-800/80 bg-slate-900/60 p-4">
          <span className="text-[11px] font-medium text-teal-400 block flex items-center gap-1.5">
            <Send className="h-3.5 w-3.5" /> Sent Out
          </span>
          <span className="text-2xl font-bold font-mono text-teal-300 mt-1 block">{sentCount}</span>
          <span className="text-[10px] text-slate-500">Marked as sent</span>
        </Card>
      </div>

      {/* Main Outreach Workbench: Left Column Draft List, Right Column Human Review & Edit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800/80 text-xs">
            {(['all', 'draft', 'approved', 'sent', 'rejected'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`flex-1 py-1.5 rounded-lg font-medium capitalize transition-all ${
                  filterStatus === st
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st === 'draft' ? 'Review' : st}
              </button>
            ))}
          </div>

          <Card className="border-slate-800/80">
            <CardHeader className="py-3.5 px-4 border-b border-slate-800/60 flex flex-row items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-emerald-400" />
                Outreach Queue ({drafts.length})
              </span>
            </CardHeader>
            <CardContent className="p-2 space-y-2 max-h-[620px] overflow-y-auto">
              {isLoading ? (
                <div className="py-12 text-center text-xs text-slate-500 animate-pulse">
                  Loading outreach queue...
                </div>
              ) : drafts.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-800 rounded-lg p-4">
                  <Send className="h-6 w-6 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-400 font-medium">No outreach drafts found</p>
                  <p className="text-[11px] text-slate-500 mt-1 mb-3">
                    Generate your first tailored pitch for an audited contractor.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsModalOpen(true)}
                    className="text-xs"
                  >
                    Generate Draft
                  </Button>
                </div>
              ) : (
                drafts.map((d) => {
                  const isSelected = d.id === selectedDraftId;
                  const statusBadgeColor =
                    d.status === 'approved'
                      ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
                      : d.status === 'sent'
                      ? 'bg-teal-950 text-teal-400 border-teal-800'
                      : d.status === 'rejected'
                      ? 'bg-rose-950 text-rose-400 border-rose-800'
                      : 'bg-amber-950 text-amber-400 border-amber-800';

                  return (
                    <div
                      key={d.id}
                      onClick={() => handleSelectDraft(d)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-emerald-500/80 bg-slate-900/90 shadow-sm'
                          : 'border-slate-800/80 bg-slate-900/30 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-semibold text-white">
                            {d.lead?.business_name || 'Prospect'}
                          </h4>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {d.subject}
                          </p>
                        </div>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-mono uppercase font-semibold border shrink-0 ${statusBadgeColor}`}
                        >
                          {d.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2.5 pt-2 border-t border-slate-800/40">
                        <span className="capitalize">{d.template_type.replace(/_/g, ' ')}</span>
                        <span>{new Date(d.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Editor & Human Sign-Off (7 cols) */}
        <div className="lg:col-span-7">
          {selectedDraft ? (
            <Card className="border-emerald-500/30 bg-slate-900/50 shadow-xl">
              <CardHeader className="border-b border-slate-800/80 pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base text-white">
                        {selectedDraft.lead?.business_name}
                      </CardTitle>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                        {selectedDraft.lead?.city || 'US'}
                      </span>
                    </div>
                    <CardDescription className="text-xs mt-0.5">
                      Target Website:{' '}
                      <a
                        href={selectedDraft.lead?.website || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-400 hover:underline inline-flex items-center gap-1 font-mono"
                      >
                        {selectedDraft.lead?.website} <ExternalLink className="h-3 w-3" />
                      </a>
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyToClipboard}
                      className="text-xs gap-1.5 border-slate-700 text-slate-200"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy Email
                        </>
                      )}
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteDraft(selectedDraft.id)}
                      className="text-rose-400 hover:bg-rose-950/40 border-rose-900/40 p-2"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Audit Context Callout */}
                {selectedDraft.audit_opportunity_summary && (
                  <div className="mt-3 rounded-lg bg-emerald-950/20 border border-emerald-800/40 p-2.5 text-xs text-emerald-300 flex items-start gap-2">
                    <Zap className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    <div>
                      <span className="font-semibold block text-[11px] text-emerald-400 uppercase tracking-wider">
                        Audit Intelligence Angle
                      </span>
                      <span className="text-slate-300 text-xs">
                        {selectedDraft.audit_opportunity_summary}
                      </span>
                    </div>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {/* Recipient Email & 1-Click Send Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span className="text-slate-400 font-medium">Recipient Email:</span>
                    <span className="font-mono font-semibold text-emerald-300">
                      {selectedDraft.lead?.email || selectedDraft.recipient_email || 'No email on file'}
                    </span>
                  </div>

                  {(selectedDraft.lead?.email || selectedDraft.recipient_email) && (
                    <a
                      href={`mailto:${selectedDraft.lead?.email || selectedDraft.recipient_email}?subject=${encodeURIComponent(
                        editingSubject
                      )}&body=${encodeURIComponent(editingBody)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                      <Send className="h-3 w-3" />
                      Open in Mail App & Send
                    </a>
                  )}
                </div>

                {/* Subject Line Editor */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Email Subject Line
                  </label>
                  <input
                    type="text"
                    value={editingSubject}
                    onChange={(e) => setEditingSubject(e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-white font-medium focus:border-emerald-500/80 focus:outline-none"
                  />
                </div>

                {/* Email Body Editor */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Personalized Outreach Body
                  </label>
                  <textarea
                    rows={12}
                    value={editingBody}
                    onChange={(e) => setEditingBody(e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-slate-900/90 p-3.5 text-xs text-slate-100 font-mono leading-relaxed focus:border-emerald-500/80 focus:outline-none"
                  />
                </div>

                {/* Human Reviewer Notes */}
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Human Reviewer Feedback & Custom Angles (Optional)
                  </label>
                  <input
                    type="text"
                    value={reviewerNotes}
                    onChange={(e) => setReviewerNotes(e.target.value)}
                    placeholder="e.g. Verified owner name on LinkedIn: Bob Miller. Mentioned new Carrier equipment line."
                    className="w-full rounded-lg border border-slate-800 bg-slate-900/60 px-3.5 py-1.5 text-xs text-slate-300 placeholder:text-slate-500 focus:border-emerald-500/80 focus:outline-none"
                  />
                </div>

                {/* Sign-Off Action Bar */}
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Current Status:</span>
                    <span className="text-xs font-mono font-bold capitalize text-white">
                      {selectedDraft.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {selectedDraft.status !== 'rejected' && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => handleStatusUpdate('rejected')}
                        className="text-xs text-rose-400 hover:bg-rose-950/40 border-slate-800"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </Button>
                    )}

                    {selectedDraft.status !== 'approved' && selectedDraft.status !== 'sent' && (
                      <Button
                        size="sm"
                        disabled={isSaving}
                        onClick={() => handleStatusUpdate('approved')}
                        className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950/40"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve Draft
                      </Button>
                    )}

                    {selectedDraft.status !== 'sent' && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => handleStatusUpdate('sent')}
                        className="text-xs gap-1.5 border-teal-500/40 text-teal-300 hover:bg-teal-950/30"
                      >
                        <Send className="h-3.5 w-3.5" /> Mark as Sent
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed border-slate-800 bg-slate-900/20 py-24 text-center">
              <Send className="h-10 w-10 text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-white">Select a Draft to Review</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Pick a draft from the queue on the left to review personalization tags, edit copy, and approve.
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* Generate New Outreach Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Generate Personalized Cold Outreach"
        description="Creates an AI-assisted cold outreach draft based on your verified website audit findings."
      >
        <form onSubmit={handleGenerateSubmit} className="space-y-4">
          {modalError && (
            <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-xs text-rose-300">
              {modalError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Select Prospect Lead
            </label>
            <select
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
            >
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.business_name} ({l.city ? `${l.city}, ` : ''}{l.state || 'US'}) — Score: {l.lead_score}/100
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Strategic Pitch Angle
            </label>
            <div className="space-y-2">
              {[
                {
                  id: 'after_hours_booking',
                  title: 'After-Hours Booking Funnel',
                  desc: 'Focuses on 40% of emergency HVAC breakdowns occurring after 6 PM without direct scheduler.',
                },
                {
                  id: 'mobile_emergency_cta',
                  title: 'Mobile 1-Tap Emergency CTA',
                  desc: 'Focuses on mobile friction and lack of persistent tap-to-call during heatwaves / freezes.',
                },
                {
                  id: 'ai_receptionist',
                  title: '24/7 AI HVAC Receptionist',
                  desc: 'Promotes an automated webchat assistant answering pricing & booking dispatch slots.',
                },
                {
                  id: 'full_conversion_audit',
                  title: 'Comprehensive Conversion Audit',
                  desc: 'Complete digital agency overview presenting 3 critical revenue bottlenecks.',
                },
              ].map((tpl) => (
                <label
                  key={tpl.id}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer text-xs transition-all ${
                    selectedTemplate === tpl.id
                      ? 'border-emerald-500/80 bg-emerald-950/20 text-white'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="template"
                    value={tpl.id}
                    checked={selectedTemplate === tpl.id}
                    onChange={(e) => setSelectedTemplate(e.target.value as OutreachTemplateType)}
                    className="mt-0.5 accent-emerald-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-semibold text-slate-200 block">{tpl.title}</span>
                    <span className="text-[11px] text-slate-400 mt-0.5 block">{tpl.desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Sender Name
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-xs text-white focus:border-emerald-500/80 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Your Agency Name
              </label>
              <input
                type="text"
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-xs text-white focus:border-emerald-500/80 focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={isGenerating}
              className="text-xs gap-1.5 shadow-md shadow-emerald-950/40"
            >
              <Sparkles className="h-3.5 w-3.5" /> Generate Outreach Draft
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
