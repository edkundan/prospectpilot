'use client';

import React from 'react';
import Link from 'next/link';
import { Database, Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface HeaderProps {
  onAddLeadClick?: () => void;
}

export function Header({ onAddLeadClick }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b border-slate-800/80 bg-[#070c18]/90 px-6 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-semibold text-slate-200">ProspectPilot</span>
          <span>/</span>
          <span className="text-emerald-400 font-mono">HVAC Intelligence Platform</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Database connectivity pill */}
        <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] text-slate-300">
          <Database className="h-3 w-3 text-emerald-400" />
          <span>PostgreSQL (Supabase Engine)</span>
        </div>

        {/* Quick action buttons */}
        <Link href="/campaigns/new">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            New Campaign
          </Button>
        </Link>

        {onAddLeadClick && (
          <Button onClick={onAddLeadClick} size="sm" className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Lead
          </Button>
        )}
      </div>
    </header>
  );
}
