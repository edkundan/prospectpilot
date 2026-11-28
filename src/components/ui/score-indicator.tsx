import React from 'react';
import { cn } from '@/lib/utils/cn';

interface ScoreIndicatorProps {
  score: number;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function ScoreIndicator({
  score,
  showLabel = false,
  size = 'md',
  className,
}: ScoreIndicatorProps) {
  let color = 'text-slate-400 bg-slate-900 border-slate-800';
  let badgeColor = 'text-slate-300 bg-slate-800/80';
  let label = 'Low';

  if (score >= 70) {
    color = 'text-emerald-400 bg-emerald-950/40 border-emerald-800/40';
    badgeColor = 'text-emerald-300 bg-emerald-950/80';
    label = 'High Fit';
  } else if (score >= 40) {
    color = 'text-amber-400 bg-amber-950/40 border-amber-800/40';
    badgeColor = 'text-amber-300 bg-amber-950/80';
    label = 'Medium Fit';
  }

  const sizes = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1.5 font-bold',
  };

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <span
        className={cn(
          'inline-flex items-center justify-center font-mono font-semibold rounded-md border',
          sizes[size],
          color
        )}
      >
        {score}
        <span className="text-[10px] text-slate-500 font-normal ml-0.5">/100</span>
      </span>
      {showLabel && (
        <span className={cn('text-[11px] font-medium px-2 py-0.5 rounded', badgeColor)}>
          {label}
        </span>
      )}
    </div>
  );
}
