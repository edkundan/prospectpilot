'use client';

import React from 'react';
import { Compass, CheckCircle2, Globe, Database, Search } from 'lucide-react';
import { DiscoveryJobStatus } from '@/types';

interface DiscoveryProgressCardProps {
  job: DiscoveryJobStatus | null;
  targetCount: number;
}

function computeProgress(
  job: DiscoveryJobStatus | null,
  targetCount: number
): { percent: number; stage: 1 | 2 | 3 } {
  if (!job) return { percent: 8, stage: 1 };
  if (job.status === 'completed') return { percent: 100, stage: 3 };

  const msg = (job.message || '').toLowerCase();
  const safeTarget = Math.max(targetCount, 1);

  // Stage 3: Crawling websites & saving leads incrementally
  if (msg.includes('crawling') || msg.includes('saved') || job.recordsInserted > 0 || job.recordsFound > 0) {
    const ratio = Math.min((job.recordsFound || job.recordsInserted) / safeTarget, 1);
    const pct = Math.min(96, Math.max(60, Math.round(60 + ratio * 36)));
    return { percent: pct, stage: 3 };
  }

  // Stage 2: Extracting Google Maps place details
  const extractMatch = msg.match(/extracted\s+(\d+)\s*\/\s*(\d+)/i);
  if (extractMatch) {
    const done = Number(extractMatch[1]);
    const total = Math.max(Number(extractMatch[2]), 1);
    const pct = Math.round(30 + (done / total) * 30);
    return { percent: Math.min(60, pct), stage: 2 };
  }
  if (msg.includes('extracting details')) {
    return { percent: 32, stage: 2 };
  }

  // Stage 1: Searching Google Maps & scrolling results
  const searchMatch = msg.match(/\((\d+)\s*\/\s*(\d+)\s+found/i);
  if (searchMatch) {
    const found = Number(searchMatch[1]);
    const total = Math.max(Number(searchMatch[2]), 1);
    const pct = Math.round(10 + (found / total) * 20);
    return { percent: Math.min(30, pct), stage: 1 };
  }

  return { percent: 12, stage: 1 };
}

export function DiscoveryProgressCard({ job, targetCount }: DiscoveryProgressCardProps) {
  const { percent, stage } = computeProgress(job, targetCount);

  const steps = [
    { id: 1, label: 'Maps Search', icon: Search },
    { id: 2, label: 'Business Details', icon: Globe },
    { id: 3, label: 'Email & DB Save', icon: Database },
  ] as const;

  return (
    <div className="rounded-xl border border-emerald-500/40 bg-slate-950/90 p-5 space-y-4 shadow-lg shadow-emerald-950/20">
      {/* Header + Percentage */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-950/80 border border-emerald-800/60">
            <Compass className="h-4 w-4 text-emerald-400 animate-spin" style={{ animationDuration: '3s' }} />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-white">
              Live Discovery Pipeline Running
            </h4>
            <p className="text-[11px] text-emerald-400/90 font-mono mt-0.5 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
              {job?.message || 'Initializing headless Chrome scraper...'}
            </p>
          </div>
        </div>

        <span className="text-lg font-bold font-mono text-emerald-400 shrink-0">
          {percent}%
        </span>
      </div>

      {/* Animated Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300 transition-all duration-700 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* 3-Step Visual Pipeline */}
      <div className="grid grid-cols-3 gap-2">
        {steps.map((step) => {
          const Icon = step.icon;
          const isDone = stage > step.id;
          const isActive = stage === step.id;

          return (
            <div
              key={step.id}
              className={`rounded-lg border px-2.5 py-2 flex items-center gap-2 text-[11px] transition-colors ${
                isDone
                  ? 'border-emerald-800/70 bg-emerald-950/40 text-emerald-300'
                  : isActive
                  ? 'border-emerald-500/70 bg-emerald-950/25 text-white font-medium'
                  : 'border-slate-800 bg-slate-900/50 text-slate-500'
              }`}
            >
              {isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-emerald-400 animate-pulse' : 'text-slate-600'}`} />
              )}
              <span className="truncate">{step.label}</span>
            </div>
          );
        })}
      </div>

      {/* Live Counters */}
      <div className="grid grid-cols-3 gap-2.5 pt-1">
        <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5 text-center">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
            Processed
          </span>
          <span className="text-base font-bold font-mono text-slate-200">
            {job?.recordsFound ?? 0}
            <span className="text-[11px] text-slate-500 font-normal">/{targetCount}</span>
          </span>
        </div>
        <div className="rounded-lg bg-emerald-950/30 border border-emerald-800/40 p-2.5 text-center">
          <span className="text-[10px] text-emerald-400 uppercase tracking-wider block">
            Saved Live
          </span>
          <span className="text-base font-bold font-mono text-emerald-300">
            {job?.recordsInserted ?? 0}
          </span>
        </div>
        <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5 text-center">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
            Duplicates
          </span>
          <span className="text-base font-bold font-mono text-amber-300">
            {job?.duplicatesSkipped ?? 0}
          </span>
        </div>
      </div>
    </div>
  );
}
