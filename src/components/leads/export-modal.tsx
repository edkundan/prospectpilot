'use client';

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  CheckCircle2,
  Filter,
  Sparkles,
  Share2,
  Mail,
  Loader2,
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaignId?: string;
  campaignName?: string;
}

export function ExportModal({
  isOpen,
  onClose,
  campaignId,
  campaignName,
}: ExportModalProps) {
  const [datePreset, setDatePreset] = useState<'all' | 'today' | '7days' | '30days' | 'custom'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [isExporting, setIsExporting] = useState(false);

  // Compute actual date strings based on preset
  const getDateRange = () => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    if (datePreset === 'today') {
      return { start: todayStr, end: todayStr };
    }
    if (datePreset === '7days') {
      const past = new Date();
      past.setDate(past.getDate() - 7);
      return { start: past.toISOString().split('T')[0], end: todayStr };
    }
    if (datePreset === '30days') {
      const past = new Date();
      past.setDate(past.getDate() - 30);
      return { start: past.toISOString().split('T')[0], end: todayStr };
    }
    if (datePreset === 'custom') {
      return { start: startDate, end: endDate };
    }
    return { start: '', end: '' };
  };

  const handleDownload = async () => {
    setIsExporting(true);
    try {
      const { start, end } = getDateRange();
      const params = new URLSearchParams();
      params.set('format', format);
      if (campaignId) params.set('campaign_id', campaignId);
      if (statusFilter) params.set('lead_status', statusFilter);
      if (start) params.set('startDate', start);
      if (end) params.set('endDate', end);

      const url = `/api/leads/export?${params.toString()}`;
      
      // Trigger download via hidden anchor
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `prospectpilot-leads-${new Date().toISOString().split('T')[0]}.${format}`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Give a tiny delay before closing so user sees confirmation
      setTimeout(() => {
        setIsExporting(false);
        onClose();
      }, 800);
    } catch (err) {
      console.error('Export download error:', err);
      setIsExporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export Leads to Excel / CSV"
      description="Download qualified contractor records with emails, social media follower intelligence, and recommended agency services."
      maxWidth="lg"
    >
      <div className="space-y-5">
        {/* Scope Banner */}
        <div className="rounded-lg bg-emerald-950/20 border border-emerald-800/40 p-3.5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-emerald-300">
            <FileSpreadsheet className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              Export Scope:{' '}
              <strong className="text-white">
                {campaignName ? `Campaign: ${campaignName}` : 'All Workspace Leads'}
              </strong>
            </span>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/50">
            Rich Intelligence Format
          </span>
        </div>

        {/* Date Filter Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-200 mb-2 flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-emerald-400" />
            Date Range Filter
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: '7days', label: 'Last 7 Days' },
              { id: '30days', label: 'Last 30 Days' },
              { id: 'custom', label: 'Custom Range' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setDatePreset(p.id as 'all' | 'today' | '7days' | '30days' | 'custom')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all text-center cursor-pointer ${
                  datePreset === p.id
                    ? 'border-emerald-500 bg-emerald-950/30 text-emerald-300 font-semibold shadow-sm'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Custom Date Pickers */}
          {datePreset === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-800/60">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Start Date (From)</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">End Date (To)</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Lead Status Filter & Format */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-2 flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              Lead Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="">All Lead Statuses</option>
              <option value="New">New</option>
              <option value="Analyzing">Analyzing</option>
              <option value="Qualified">Qualified</option>
              <option value="Contacted">Contacted</option>
              <option value="Interested">Interested</option>
              <option value="Converted">Converted</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-2 flex items-center gap-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5 text-slate-400" />
              File Format
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFormat('xlsx')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all text-center cursor-pointer ${
                  format === 'xlsx'
                    ? 'border-emerald-500 bg-emerald-950/30 text-emerald-300 font-semibold'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all text-center cursor-pointer ${
                  format === 'csv'
                    ? 'border-emerald-500 bg-emerald-950/30 text-emerald-300 font-semibold'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                CSV (.csv)
              </button>
            </div>
          </div>
        </div>

        {/* Included Data Preview */}
        <div className="rounded-lg bg-slate-900/70 p-3.5 border border-slate-800 text-xs space-y-2">
          <span className="font-semibold text-slate-200 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Included Intelligence Columns:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-400 pt-1">
            <div className="flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Business & Category
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Website & Clean Domain
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <Mail className="h-3 w-3" /> Contact Email Address
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Direct Phone & Address
            </div>
            <div className="flex items-center gap-1.5 text-blue-400 font-medium">
              <Share2 className="h-3 w-3" /> Social Media & Followers
            </div>
            <div className="flex items-center gap-1.5 text-amber-400 font-medium">
              <Sparkles className="h-3 w-3" /> Services We Can Pitch
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Google Star Rating & Reviews
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Lead Score & Status
            </div>
            <div className="flex items-center gap-1.5 text-slate-300">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" /> Discovery Date Stamp
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isExporting} className="text-xs">
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleDownload}
            disabled={isExporting}
            className="text-xs gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium shadow-md shadow-emerald-950/40"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generating Excel...
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                Download {format === 'xlsx' ? 'Excel Spreadsheet (.xlsx)' : 'CSV (.csv)'}
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
