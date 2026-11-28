'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Target,
  Compass,
  Users,
  SearchCode,
  Send,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Flame,
  Building2,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  isComingSoon?: boolean;
}

const navItems: NavItem[] = [
  { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Campaigns', href: '/campaigns', icon: Target },
  { name: 'Lead Discovery', href: '/discovery', icon: Compass },
  { name: 'All Leads', href: '/leads', icon: Users },
  { name: 'Website Audits', href: '/audits', icon: SearchCode },
  { name: 'Outreach', href: '/outreach', icon: Send },
  { name: 'Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        'relative flex flex-col border-r border-slate-800/80 bg-[#090e1a] transition-all duration-200 select-none z-30 shrink-0',
        isCollapsed ? 'w-18' : 'w-64'
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-800/80">
        <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 shadow-sm shadow-emerald-950/50">
            <Flame className="h-5 w-5 text-white" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col truncate">
              <span className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
                ProspectPilot
                <span className="text-[10px] font-extrabold px-1.5 py-0.2 bg-emerald-950 text-emerald-400 border border-emerald-800/60 rounded">
                  AI
                </span>
              </span>
              <span className="text-[11px] text-slate-400 truncate">Agency Lead Intelligence</span>
            </div>
          )}
        </Link>
      </div>

      {/* Target Niche Callout (Expanded only) */}
      {!isCollapsed && (
        <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-800/60 flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Active Niche</span>
            <span className="text-xs font-medium text-slate-200 flex items-center gap-1">
              <Building2 className="h-3 w-3 text-emerald-400" />
              US HVAC Contractors
            </span>
          </div>
        </div>
      )}

      {/* Navigation List */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href !== '#' &&
            (pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href)));

          if (item.isComingSoon) {
            return (
              <div
                key={item.name}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 cursor-not-allowed opacity-70',
                  isCollapsed && 'justify-center px-2'
                )}
                title="Coming in Milestone 4"
              >
                <Icon className="h-4 w-4 shrink-0 text-slate-500" />
                {!isCollapsed && (
                  <span className="flex items-center justify-between w-full">
                    <span>{item.name}</span>
                    <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 border border-slate-700/50">
                      Soon
                    </span>
                  </span>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                isActive
                  ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/40 shadow-xs'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white',
                isCollapsed && 'justify-center px-2'
              )}
              title={isCollapsed ? item.name : undefined}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  isActive ? 'text-emerald-400' : 'text-slate-400'
                )}
              />
              {!isCollapsed && <span>{item.name}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse Toggle */}
      <div className="p-3 border-t border-slate-800/80 flex items-center justify-between">
        {!isCollapsed && (
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="h-7 w-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-emerald-400 shrink-0">
              PP
            </div>
            <div className="truncate">
              <p className="text-xs font-medium text-slate-200 truncate">Agency Workspace</p>
              <p className="text-[10px] text-slate-400 truncate">Production Pilot</p>
            </div>
          </div>
        )}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer ml-auto"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>
    </aside>
  );
}
