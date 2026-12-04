'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft,
  Globe,
  MapPin,
  Calendar,
  Sparkles,
  SearchCode,
  Activity,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Zap,
  PhoneCall,
  Smartphone,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  DollarSign,
  TrendingUp,
  ExternalLink,
  Send,
  Copy,
  Check,
  Share2,
  Star,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScoreIndicator } from '@/components/ui/score-indicator';
import { StatusBadge } from '@/components/ui/status-badge';
import { Lead, LeadStatus, LeadAudit, WebsiteAuditReport, OutreachDraft, FollowUpTask, LeadReply } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function LeadDetailPage() {
  const router = useRouter();
  const routeParams = useParams();
  const id = typeof routeParams?.id === 'string' ? routeParams.id : Array.isArray(routeParams?.id) ? routeParams.id[0] : '';

  const [lead, setLead] = useState<Lead | null>(null);
  const [audits, setAudits] = useState<LeadAudit[]>([]);
  const [outreachDrafts, setOutreachDrafts] = useState<OutreachDraft[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpTask[]>([]);
  const [replies, setReplies] = useState<LeadReply[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isGeneratingOutreach, setIsGeneratingOutreach] = useState(false);
  const [isLoggingReply, setIsLoggingReply] = useState(false);
  const [replyInputText, setReplyInputText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedDraftId, setCopiedDraftId] = useState<string | null>(null);

  // Live Website Email Crawler state
  const [isCrawling, setIsCrawling] = useState(false);
  const [crawlResult, setCrawlResult] = useState<{
    emails: string[];
    primaryEmail: string | null;
    emailSource: string | null;
    scannedPages: string[];
    isFallback: boolean;
  } | null>(null);
  const [crawlFeedback, setCrawlFeedback] = useState<string | null>(null);

  // Editable fields
  const [leadStatus, setLeadStatus] = useState<LeadStatus>('New');
  const [leadScore, setLeadScore] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [website, setWebsite] = useState<string>('');

  const fetchLeadAndAudits = useCallback(async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setError(null);

      const [leadRes, auditsRes, outreachRes, followupsRes, repliesRes] = await Promise.all([
        safeFetchJson<Lead>(`/api/leads/${id}`),
        safeFetchJson<LeadAudit[]>(`/api/audits?leadId=${id}`),
        safeFetchJson<OutreachDraft[]>(`/api/outreach?leadId=${id}`),
        safeFetchJson<FollowUpTask[]>(`/api/followups?leadId=${id}`),
        safeFetchJson<LeadReply[]>(`/api/replies?leadId=${id}`),
      ]);

      if (!leadRes.ok || !leadRes.data) {
        setLead(null);
        setError(leadRes.error || 'Lead not found');
        return;
      }

      const data: Lead = leadRes.data;
      setLead(data);
      setLeadStatus(data.lead_status);
      setLeadScore(data.lead_score);
      setNotes(data.notes || '');
      setPhone(data.phone || '');
      setEmail(data.email || '');
      setWebsite(data.website || '');

      setAudits(auditsRes.ok && Array.isArray(auditsRes.data) ? auditsRes.data : []);
      setOutreachDrafts(outreachRes.ok && Array.isArray(outreachRes.data) ? outreachRes.data : []);
      setFollowUps(followupsRes.ok && Array.isArray(followupsRes.data) ? followupsRes.data : []);
      setReplies(repliesRes.ok && Array.isArray(repliesRes.data) ? repliesRes.data : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch lead details';
      console.error(err);
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLeadAndAudits();
  }, [fetchLeadAndAudits]);

  const handleUpdate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);
    setError(null);

    try {
      const res = await safeFetchJson<Lead>(`/api/leads/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lead_status: leadStatus,
          lead_score: Number(leadScore),
          notes,
          phone,
          email: email.trim() || null,
          website,
        }),
      });

      if (!res.ok || !res.data) throw new Error(res.error || 'Failed to save changes');

      setLead(res.data);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunAudit = async () => {
    if (!lead?.website) {
      setAuditError('This lead has no website URL configured to audit.');
      return;
    }

    setIsAuditing(true);
    setAuditError(null);

    try {
      const res = await safeFetchJson('/api/audits/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: id }),
      });

      if (!res.ok) throw new Error(res.error || 'Audit analysis failed');

      // Refresh lead details and audit list
      await fetchLeadAndAudits();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to run website audit';
      setAuditError(msg);
    } finally {
      setIsAuditing(false);
    }
  };

  const handleGenerateOutreach = async () => {
    setIsGeneratingOutreach(true);
    try {
      const res = await safeFetchJson('/api/outreach/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: id }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to generate outreach pitch');

      await fetchLeadAndAudits();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Generation failed';
      alert(msg);
    } finally {
      setIsGeneratingOutreach(false);
    }
  };

  const handleCrawlEmail = async () => {
    if (!lead || !lead.website) return;
    setIsCrawling(true);
    setCrawlFeedback('Connecting to contractor website & scanning contact pages for real email...');
    try {
      const res = await safeFetchJson<{ crawler: { emails: string[]; primaryEmail: string | null; emailSource: string | null; scannedPages: string[]; isFallback: boolean } }>(
        `/api/leads/${id}/crawl`,
        { method: 'POST' }
      );
      if (!res.ok || !res.data) throw new Error(res.error || 'Crawler failed');

      const crawler = res.data.crawler;
      setCrawlResult(crawler);
      if (crawler.primaryEmail) {
        setEmail(crawler.primaryEmail);
        setCrawlFeedback(
          `Extracted ${crawler.emails.length} email(s)! Set primary to ${crawler.primaryEmail} (${
            crawler.emailSource === 'mailto'
              ? 'mailto: link'
              : crawler.emailSource === 'contact_page'
              ? '/contact page'
              : 'page text'
          })`
        );
      } else {
        setCrawlFeedback('Scan completed. No direct email address detected in website HTML.');
      }
      await fetchLeadAndAudits();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Crawler error';
      setCrawlFeedback(`Crawler error: ${msg}`);
    } finally {
      setIsCrawling(false);
    }
  };

  const handleCopyDraft = (text: string, draftId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedDraftId(draftId);
    setTimeout(() => setCopiedDraftId(null), 2500);
  };

  const handleRecordReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyInputText.trim()) return;

    setIsLoggingReply(true);
    try {
      const res = await safeFetchJson('/api/replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: id,
          replyText: replyInputText.trim(),
        }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to record reply');

      setReplyInputText('');
      await fetchLeadAndAudits();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to record reply';
      alert(msg);
    } finally {
      setIsLoggingReply(false);
    }
  };

  const handleCompleteFollowUp = async (followUpId: string) => {
    try {
      const res = await safeFetchJson(`/api/followups/${followUpId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      });
      if (!res.ok) throw new Error(res.error || 'Failed to complete task');
      await fetchLeadAndAudits();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to complete task';
      alert(msg);
    }
  };

  const handleDelete = async () => {
    if (!lead) return;
    if (!confirm(`Are you sure you want to permanently delete "${lead.business_name}"?`)) {
      return;
    }

    try {
      const res = await safeFetchJson(`/api/leads/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.error || 'Failed to delete lead');
      router.push('/leads');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      alert(msg);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center text-sm text-slate-500 animate-pulse">
        Loading lead intelligence profile...
      </div>
    );
  }

  if (error && !lead) {
    return (
      <div className="space-y-4">
        <Link href="/leads">
          <Button variant="outline" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back to Leads
          </Button>
        </Link>
        <div className="rounded-xl bg-rose-950/40 border border-rose-800 p-6 text-center text-rose-300 text-sm">
          {error}
        </div>
      </div>
    );
  }

  if (!lead) return null;

  const latestAudit = audits.length > 0 ? (audits[0].audit_results as unknown as WebsiteAuditReport) : null;

  return (
    <div className="space-y-6">
      {/* Top Nav Back & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/leads">
            <Button variant="outline" size="sm" className="gap-2 h-9">
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-white">{lead.business_name}</h1>
              <StatusBadge status={leadStatus} />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {lead.category} • {lead.city ? `${lead.city}, ` : ''}{lead.state || lead.country}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {lead.website && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCrawlEmail}
              isLoading={isCrawling}
              className="gap-2 text-xs border-blue-500/40 text-blue-400 hover:bg-blue-950/30"
              title="Scrapes contractor's live website HTML (footer & /contact page) to find real email"
            >
              <Mail className="h-4 w-4 text-blue-400" />
              {isCrawling ? 'Crawling...' : 'Crawl Real Email'}
            </Button>
          )}

          {lead.website && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRunAudit}
              isLoading={isAuditing}
              className="gap-2 text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-950/30"
            >
              <Sparkles className="h-4 w-4 text-emerald-400" />
              {latestAudit ? 'Re-Run AI Audit' : 'Run AI Website Audit'}
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerateOutreach}
            isLoading={isGeneratingOutreach}
            className="gap-2 text-xs border-teal-500/40 text-teal-400 hover:bg-teal-950/30"
          >
            <Send className="h-4 w-4 text-teal-400" />
            Generate Outreach Pitch
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleDelete}
            className="text-rose-400 hover:text-rose-300 hover:bg-rose-950/50 border-rose-900/50"
          >
            <Trash2 className="h-4 w-4" />
          </Button>

          <Button
            size="sm"
            onClick={() => handleUpdate()}
            isLoading={isSaving}
            className="gap-2 text-xs shadow-md shadow-emerald-950/50"
          >
            <Save className="h-4 w-4" /> Save Lead
          </Button>
        </div>
      </div>

      {saveSuccess && (
        <div className="rounded-lg bg-emerald-950/40 border border-emerald-800 p-3 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>Lead profile and prospect scoring updated successfully.</span>
        </div>
      )}

      {auditError && (
        <div className="rounded-lg bg-rose-950/40 border border-rose-800 p-3 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{auditError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Opportunity Audit & Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* AI Opportunity Audit Card */}
          {latestAudit ? (
            <Card className="border-emerald-500/30 bg-slate-900/40 shadow-lg shadow-emerald-950/10">
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-800/60">
                      <SearchCode className="h-5 w-5 text-emerald-400" />
                    </div>
                    <div>
                      <CardTitle className="text-base text-white">
                        AI Website & Opportunity Intelligence
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Scanned {new Date(audits[0].created_at).toLocaleString()} • {latestAudit.website}
                      </CardDescription>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                        Agency Opportunity
                      </span>
                      <span className="text-xs font-semibold text-emerald-400">
                        {latestAudit.opportunityLevel} Priority
                      </span>
                    </div>
                    <ScoreIndicator score={latestAudit.opportunityScore} size="lg" showLabel />
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Score breakdown metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block mb-1">Health Score</span>
                    <span className="text-xl font-bold font-mono text-slate-200">
                      {latestAudit.websiteHealthScore}/100
                    </span>
                  </div>

                  <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block mb-1">Response Time</span>
                    <span className="text-xl font-bold font-mono text-emerald-400">
                      {latestAudit.responseTimeMs}ms
                    </span>
                  </div>

                  <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block mb-1">SSL Security</span>
                    <span className="text-xs font-semibold flex items-center justify-center gap-1 mt-1.5 text-slate-200">
                      {latestAudit.sslValid ? (
                        <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 text-rose-400" />
                      )}
                      {latestAudit.sslValid ? 'Secure' : 'Insecure'}
                    </span>
                  </div>

                  <div className="rounded-lg bg-slate-900/80 p-3 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400 block mb-1">Mobile Viewport</span>
                    <span className="text-xs font-semibold flex items-center justify-center gap-1 mt-1.5 text-slate-200">
                      {latestAudit.hasMobileViewport ? (
                        <Smartphone className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-400" />
                      )}
                      {latestAudit.hasMobileViewport ? 'Responsive' : 'Desktop Only'}
                    </span>
                  </div>
                </div>

                {/* Conversion & Automation Matrix */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5 text-emerald-400" />
                    HVAC Conversion & Automation Audit
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div
                      className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                        latestAudit.hasOnlineBooking
                          ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                          : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {latestAudit.hasOnlineBooking ? (
                          <CheckCircle2 className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                        <span>Online Booking / Dispatch</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900">
                        {latestAudit.hasOnlineBooking
                          ? latestAudit.bookingSystemDetected || 'Active'
                          : 'OPPORTUNITY: Missing'}
                      </span>
                    </div>

                    <div
                      className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                        latestAudit.hasClickToCall
                          ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                          : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {latestAudit.hasClickToCall ? (
                          <PhoneCall className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                        <span>1-Tap Mobile Click-to-Call</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900">
                        {latestAudit.hasClickToCall ? 'Detected' : 'OPPORTUNITY: Missing'}
                      </span>
                    </div>

                    <div
                      className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                        latestAudit.hasEmergencyCta
                          ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                          : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {latestAudit.hasEmergencyCta ? (
                          <CheckCircle2 className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                        <span>24/7 Emergency Dispatch CTA</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900">
                        {latestAudit.hasEmergencyCta ? 'Highlighted' : 'OPPORTUNITY: Missing'}
                      </span>
                    </div>

                    <div
                      className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                        latestAudit.hasChatWidget
                          ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                          : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {latestAudit.hasChatWidget ? (
                          <MessageSquare className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                        <span>After-Hours Chat / AI Webchat</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900">
                        {latestAudit.hasChatWidget
                          ? latestAudit.chatSystemDetected || 'Active'
                          : 'OPPORTUNITY: Missing'}
                      </span>
                    </div>

                    <div
                      className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                        latestAudit.hasFinancingCallout
                          ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                          : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {latestAudit.hasFinancingCallout ? (
                          <DollarSign className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                        <span>HVAC Replacement Financing</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900">
                        {latestAudit.hasFinancingCallout ? 'Promoted' : 'OPPORTUNITY: Missing'}
                      </span>
                    </div>

                    <div
                      className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
                        latestAudit.hasReviewsWidget
                          ? 'bg-slate-900/60 border-slate-800 text-slate-300'
                          : 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {latestAudit.hasReviewsWidget ? (
                          <CheckCircle2 className="h-4 w-4 text-slate-500 shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-emerald-400 shrink-0" />
                        )}
                        <span>Google Reviews & Trust Badges</span>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900">
                        {latestAudit.hasReviewsWidget ? 'Integrated' : 'OPPORTUNITY: Missing'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Strategic Agency Pitch Angles */}
                {latestAudit.recommendedAngles && latestAudit.recommendedAngles.length > 0 && (
                  <div className="rounded-lg bg-emerald-950/30 border border-emerald-800/40 p-4">
                    <h4 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5" />
                      Recommended Agency Outreach Angles
                    </h4>
                    <ul className="space-y-2">
                      {latestAudit.recommendedAngles.map((angle, idx) => (
                        <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                          <span className="text-emerald-400 font-bold shrink-0">•</span>
                          <span>{angle}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed border-slate-800 bg-slate-900/20">
              <CardContent className="py-10 text-center space-y-3">
                <Sparkles className="h-8 w-8 text-emerald-400 mx-auto" />
                <h3 className="text-sm font-semibold text-white">No Website Audit Run Yet</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Execute an automated AI website audit to inspect this contractor&apos;s booking funnel, mobile tap-to-call responsiveness, and emergency dispatch CTAs.
                </p>
                {lead.website ? (
                  <Button
                    onClick={handleRunAudit}
                    isLoading={isAuditing}
                    className="gap-2 text-xs shadow-md shadow-emerald-950/50"
                  >
                    <SearchCode className="h-4 w-4" /> Run Website Opportunity Audit
                  </Button>
                ) : (
                  <p className="text-xs text-amber-400 italic">
                    Add a website URL in the Business Profile below to enable automated auditing.
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Outreach Intelligence & Human Sign-off Drafts */}
          <Card className="border-teal-500/20 bg-slate-900/40">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-teal-400" />
                  <CardTitle className="text-base text-white">Outreach Pitch Drafts</CardTitle>
                </div>
                <CardDescription className="text-xs mt-0.5">
                  Personalized sales copy generated from website audit findings.
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleGenerateOutreach}
                  isLoading={isGeneratingOutreach}
                  className="text-xs gap-1.5 shadow-sm"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Generate Pitch
                </Button>
                <Link href="/outreach">
                  <Button variant="outline" size="sm" className="text-xs border-slate-800">
                    Open Hub
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {outreachDrafts.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-800 text-center text-xs text-slate-400">
                  No outreach draft generated yet. Click &quot;Generate Pitch&quot; to synthesize an email hook based on this contractor&apos;s digital audit.
                </div>
              ) : (
                outreachDrafts.map((d) => (
                  <div key={d.id} className="p-3.5 rounded-lg border border-slate-800 bg-slate-950/60 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-slate-800 text-teal-300 font-semibold">
                          {d.status}
                        </span>
                        <span className="text-xs font-semibold text-slate-200">{d.subject}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyDraft(`Subject: ${d.subject}\n\n${d.body}`, d.id)}
                        className="text-xs gap-1 text-slate-400 hover:text-white"
                      >
                        {copiedDraftId === d.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </>
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-slate-400 font-mono line-clamp-3 bg-slate-900/60 p-2.5 rounded border border-slate-800/60">
                      {d.body}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Follow-Ups & Inbound Replies (Milestone 5) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Scheduled Follow-Up Tasks */}
            <Card className="border-slate-800">
              <CardHeader className="py-3 px-4 border-b border-slate-800/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-emerald-400" />
                    <CardTitle className="text-xs font-semibold text-white">Scheduled Follow-Ups</CardTitle>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">
                    {followUps.filter((f) => f.status === 'pending').length} pending
                  </span>
                </div>
              </CardHeader>
              <CardContent className="p-3 space-y-2">
                {followUps.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic py-2 text-center">
                    No follow-ups scheduled. Sequences populate automatically when outreach is marked sent.
                  </p>
                ) : (
                  followUps.map((f) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-lg border border-slate-800 bg-slate-900/50 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-200 block text-xs">{f.title}</span>
                        <span className="text-[10px] text-slate-400 block">
                          Due: {new Date(f.scheduled_at).toLocaleDateString()}
                        </span>
                      </div>
                      {f.status === 'pending' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCompleteFollowUp(f.id)}
                          className="text-[10px] h-7 px-2 border-slate-700 text-emerald-400 hover:bg-emerald-950/40"
                        >
                          Complete
                        </Button>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 font-mono">
                          Done
                        </span>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Inbound Prospect Replies & Sentiment */}
            <Card className="border-slate-800">
              <CardHeader className="py-3 px-4 border-b border-slate-800/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <MessageSquare className="h-4 w-4 text-teal-400" />
                    <CardTitle className="text-xs font-semibold text-white">Reply & Sentiment</CardTitle>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono">{replies.length} received</span>
                </div>
              </CardHeader>
              <CardContent className="p-3 space-y-2.5">
                {/* Quick Log Reply Form */}
                <form onSubmit={handleRecordReply} className="flex gap-1.5">
                  <input
                    type="text"
                    value={replyInputText}
                    onChange={(e) => setReplyInputText(e.target.value)}
                    placeholder="Log prospect reply (e.g. 'Yes, send video')..."
                    className="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    isLoading={isLoggingReply}
                    className="text-[11px] h-8 px-2.5 bg-teal-600 hover:bg-teal-500 text-white shrink-0"
                  >
                    Log Reply
                  </Button>
                </form>

                {replies.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic py-2 text-center">
                    No replies logged yet. Inbound replies automatically classify sentiment and advance lead status.
                  </p>
                ) : (
                  replies.map((r) => (
                    <div key={r.id} className="p-2.5 rounded-lg border border-slate-800 bg-slate-900/60 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200 text-[11px]">
                          &quot;{r.reply_text}&quot;
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-mono uppercase font-bold ${
                            r.sentiment === 'interested'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : r.sentiment === 'question'
                              ? 'bg-teal-950 text-teal-400 border border-teal-800'
                              : 'bg-amber-950 text-amber-400 border border-amber-800'
                          }`}
                        >
                          {r.sentiment}
                        </span>
                      </div>
                      {r.suggested_response && (
                        <div className="rounded bg-slate-950/80 p-2 border border-slate-800 text-[10px] text-slate-300">
                          <span className="text-emerald-400 font-semibold block mb-0.5">Suggested Rep Action:</span>
                          {r.suggested_response}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Lead Qualification & Status Controls */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Lead Qualification & Status</CardTitle>
              <CardDescription>
                Update the prospect lifecycle stage and review qualification scores.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Lead Lifecycle Stage
                  </label>
                  <select
                    value={leadStatus}
                    onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-100 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
                  >
                    <option value="New">New</option>
                    <option value="Analyzing">Analyzing</option>
                    <option value="Qualified">Qualified</option>
                    <option value="Contacted">Contacted</option>
                    <option value="Interested">Interested</option>
                    <option value="Not Interested">Not Interested</option>
                    <option value="Converted">Converted</option>
                    <option value="Disqualified">Disqualified</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-medium text-slate-300">
                      Opportunity Score (0–100)
                    </label>
                    <ScoreIndicator score={leadScore} size="sm" showLabel />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={leadScore}
                    onChange={(e) => setLeadScore(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact & Location Profile */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Contact & Business Profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Website Address"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="e.g. coolairhvac.com"
                />

                <Input
                  label="Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. (555) 123-4567"
                />
              </div>

              {/* Live Website Email Crawler Widget */}
              {website && (
                <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-blue-950 border border-blue-800 text-blue-400">
                        <Mail className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                          Live Website Email Crawler
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono uppercase bg-blue-950 text-blue-400 border border-blue-800">
                            Live HTML
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Scans contractor website footer, mailto: tags, and /contact page
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCrawlEmail}
                      isLoading={isCrawling}
                      className="text-xs gap-1.5 border-blue-500/40 text-blue-300 hover:bg-blue-950/40 shrink-0"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isCrawling ? 'animate-spin' : ''}`} />
                      {isCrawling ? 'Scanning...' : 'Scan Website'}
                    </Button>
                  </div>

                  {crawlFeedback && (
                    <div className="text-[11px] px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800 text-slate-300 flex items-center justify-between">
                      <span>{crawlFeedback}</span>
                      {crawlResult?.scannedPages && crawlResult.scannedPages.length > 0 && (
                        <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                          Scanned {crawlResult.scannedPages.length} page(s)
                        </span>
                      )}
                    </div>
                  )}

                  {crawlResult && crawlResult.emails.length > 1 && (
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] text-slate-400 font-medium block">
                        All candidate emails found on website:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {crawlResult.emails.map((candidate) => (
                          <button
                            key={candidate}
                            type="button"
                            onClick={() => setEmail(candidate)}
                            className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-colors ${
                              email === candidate
                                ? 'bg-emerald-950 border-emerald-500 text-emerald-300 font-bold'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {candidate} {email === candidate ? '✓ Active' : 'Use'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <Input
                  label="Business Email (Cold Outreach Recipient)"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. service@coolairhvac.com"
                  helperText="Recipient for AI-crafted cold outreach pitch drafts"
                />
              </div>

              <div className="rounded-lg bg-slate-900/60 p-4 border border-slate-800/80 text-xs space-y-2">
                <div className="flex items-center gap-2 text-slate-300">
                  <MapPin className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>
                    {lead.address ? `${lead.address}, ` : ''}
                    {lead.city ? `${lead.city}, ` : ''}
                    {lead.state || ''} {lead.country}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <Globe className="h-4 w-4 text-slate-500 shrink-0" />
                  <span>Normalized Domain: </span>
                  <span className="font-mono text-slate-200">
                    {lead.normalized_domain || 'None (duplicate protection inactive)'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
                  <span>Discovered: {new Date(lead.created_at).toLocaleString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Prospect Notes */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Agency Research Notes</CardTitle>
              <CardDescription>
                Internal intelligence: equipment brands, service areas, observed website deficiencies.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <textarea
                rows={5}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Log key notes, technician fleet size, booking funnel observations, or owner contact info..."
                className="w-full rounded-lg border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/80 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
              />
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Metadata & Activity */}
        <div className="space-y-6">
          {/* Social Media & Follower Intelligence Card */}
          <Card className="border-blue-900/40 bg-slate-900/50">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-blue-400" />
                <CardTitle className="text-sm">Social Media & Followers</CardTitle>
              </div>
              <CardDescription className="text-xs">
                Live audience size, reviews, and social engagement footprint.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {lead.social_presence ? (
                <div className="space-y-2.5">
                  {/* Google Reviews */}
                  {lead.social_presence.google && (
                    <a
                      href={lead.social_presence.google.placeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-amber-950/20 border border-amber-800/40 hover:bg-amber-950/40 transition-colors text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-amber-900/60 flex items-center justify-center text-amber-300 font-bold text-[11px]">
                          G
                        </div>
                        <div>
                          <span className="font-semibold text-slate-100 block">Google Business Profile</span>
                          <span className="text-[10px] text-slate-400">Verified Local Business</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 font-bold text-amber-300">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          <span>{lead.social_presence.google.rating} / 5.0</span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {lead.social_presence.google.reviewsCount} reviews
                        </span>
                      </div>
                    </a>
                  )}

                  {/* Facebook */}
                  {lead.social_presence.facebook && (
                    <a
                      href={lead.social_presence.facebook.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-blue-950/20 border border-blue-900/40 hover:bg-blue-950/40 transition-colors text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-blue-900/60 flex items-center justify-center text-blue-300 font-bold text-[11px]">
                          f
                        </div>
                        <div>
                          <span className="font-semibold text-slate-100 block">Facebook Page</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {lead.social_presence.facebook.handle || '@contractor'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-blue-300 text-xs">
                          {lead.social_presence.facebook.followers?.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-400 block">followers</span>
                      </div>
                    </a>
                  )}

                  {/* Instagram */}
                  {lead.social_presence.instagram && (
                    <a
                      href={lead.social_presence.instagram.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-pink-950/20 border border-pink-900/40 hover:bg-pink-950/40 transition-colors text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-pink-900/60 flex items-center justify-center text-pink-300 font-bold text-[11px]">
                          IG
                        </div>
                        <div>
                          <span className="font-semibold text-slate-100 block">Instagram</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {lead.social_presence.instagram.handle || '@contractor'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-pink-300 text-xs">
                          {lead.social_presence.instagram.followers?.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-400 block">followers</span>
                      </div>
                    </a>
                  )}

                  {/* LinkedIn */}
                  {lead.social_presence.linkedin && (
                    <a
                      href={lead.social_presence.linkedin.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg bg-sky-950/20 border border-sky-900/40 hover:bg-sky-950/40 transition-colors text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-sky-900/60 flex items-center justify-center text-sky-300 font-bold text-[11px]">
                          in
                        </div>
                        <div>
                          <span className="font-semibold text-slate-100 block">LinkedIn Profile</span>
                          <span className="text-[10px] text-slate-400">Company Page</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-sky-300 text-xs">
                          {lead.social_presence.linkedin.followers?.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-400 block">followers</span>
                      </div>
                    </a>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">No social presence data available.</div>
              )}
            </CardContent>
          </Card>

          {/* Recommended Agency Services (What We Can Pitch Them) */}
          <Card className="border-amber-900/40 bg-slate-900/50">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <CardTitle className="text-sm">Agency Services We Can Pitch</CardTitle>
              </div>
              <CardDescription className="text-xs">
                High-ticket marketing & web services tailored to this prospect&apos;s gaps.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {lead.recommended_service_details && lead.recommended_service_details.length > 0 ? (
                <div className="space-y-2.5">
                  {lead.recommended_service_details.map((svc) => (
                    <div
                      key={svc.id}
                      className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-xs text-slate-200">{svc.name}</span>
                        <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/60 whitespace-nowrap">
                          {svc.monthlyValueEstimate}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{svc.reason}</p>
                    </div>
                  ))}
                </div>
              ) : lead.recommended_services && lead.recommended_services.length > 0 ? (
                <div className="space-y-2">
                  {lead.recommended_services.map((name, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center gap-2 text-xs text-slate-200"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span>{name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">No custom services formulated yet.</div>
              )}
            </CardContent>
          </Card>

          {/* Campaign Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Campaign Relationship</CardTitle>
            </CardHeader>
            <CardContent>
              {lead.campaign ? (
                <div className="space-y-2">
                  <p className="text-xs text-slate-400">Assigned Discovery Campaign:</p>
                  <Link
                    href={`/campaigns/${lead.campaign.id}`}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors"
                  >
                    <span className="text-xs font-semibold text-slate-100">{lead.campaign.name}</span>
                  </Link>
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">
                  Not assigned to any specific campaign. Added as a standalone workspace lead.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Technical Diagnostics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Technical Diagnostics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Website Status:</span>
                  <span className="text-slate-200 capitalize font-medium">{lead.website_status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Data Source:</span>
                  <span className="text-slate-200 capitalize font-medium">{lead.source}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Audits Performed:</span>
                  <span className="text-emerald-400 font-mono font-medium">{audits.length} scans</span>
                </div>
              </div>

              {lead.website && (
                <a
                  href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-1.5 p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-emerald-400" /> Open External Site
                </a>
              )}
            </CardContent>
          </Card>

          {/* Activity Ledger */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <CardTitle className="text-sm">Activity Ledger</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-slate-400 space-y-3">
                {audits.map((a) => (
                  <div key={a.id} className="flex items-start gap-2.5">
                    <div className="h-2 w-2 rounded-full bg-emerald-400 mt-1 shrink-0" />
                    <div>
                      <p className="text-slate-200 font-medium">AI Website Audit Run</p>
                      <p className="text-[11px] text-slate-500">
                        Score: {a.opportunity_score}/100 • {new Date(a.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}

                <div className="flex items-start gap-2.5">
                  <div className="h-2 w-2 rounded-full bg-slate-600 mt-1 shrink-0" />
                  <div>
                    <p className="text-slate-200 font-medium">Record Created</p>
                    <p className="text-[11px] text-slate-500">
                      Discovered via {lead.source} on {new Date(lead.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="h-2 w-2 rounded-full bg-slate-600 mt-1 shrink-0" />
                  <div>
                    <p className="text-slate-200 font-medium">Domain Canonicalized</p>
                    <p className="text-[11px] text-slate-500">
                      {lead.normalized_domain || 'Verified'}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
