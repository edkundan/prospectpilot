import React from 'react';
import { cn } from '@/lib/utils/cn';
import { CampaignStatus, LeadStatus, WebsiteStatus } from '@/types';

interface StatusBadgeProps {
  status: LeadStatus | CampaignStatus | WebsiteStatus | string;
  size?: 'sm' | 'md';
  className?: string;
}

export function StatusBadge({ status, size = 'md', className }: StatusBadgeProps) {
  const normalized = status.toLowerCase();

  let styles = 'bg-slate-800 text-slate-300 border-slate-700/60';
  let dotColor = 'bg-slate-400';

  if (['qualified', 'converted', 'active', 'live'].includes(normalized)) {
    styles = 'bg-emerald-950/60 text-emerald-400 border-emerald-800/50';
    dotColor = 'bg-emerald-400';
  } else if (['contacted', 'paused', 'interested'].includes(normalized)) {
    styles = 'bg-amber-950/60 text-amber-300 border-amber-800/50';
    dotColor = 'bg-amber-400';
  } else if (['analyzing', 'in_progress'].includes(normalized)) {
    styles = 'bg-sky-950/60 text-sky-300 border-sky-800/50';
    dotColor = 'bg-sky-400 animate-pulse';
  } else if (['disqualified', 'down', 'invalid', 'failed'].includes(normalized)) {
    styles = 'bg-rose-950/60 text-rose-300 border-rose-800/50';
    dotColor = 'bg-rose-400';
  } else if (['new', 'draft', 'pending'].includes(normalized)) {
    styles = 'bg-blue-950/50 text-blue-300 border-blue-800/40';
    dotColor = 'bg-blue-400';
  }

  const sizeClasses =
    size === 'sm' ? 'text-[11px] px-2 py-0.5 gap-1.5' : 'text-xs px-2.5 py-1 gap-1.5';

  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full border',
        sizeClasses,
        styles,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotColor)} />
      {status}
    </span>
  );
}
