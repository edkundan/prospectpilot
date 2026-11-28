'use client';

import React, { useState } from 'react';
import { Header } from '@/components/dashboard/header';
import { Sidebar } from '@/components/dashboard/sidebar';
import { LeadModal } from '@/components/leads/lead-modal';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#070c18] text-slate-100">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <Header onAddLeadClick={() => setIsLeadModalOpen(true)} />

        <main className="flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-7xl space-y-8">
            {children}
          </div>
        </main>
      </div>

      {/* Global Add Lead Modal */}
      <LeadModal
        isOpen={isLeadModalOpen}
        onClose={() => setIsLeadModalOpen(false)}
        onSuccess={() => {
          // Trigger a window event so current page tables can refresh if needed
          window.dispatchEvent(new CustomEvent('lead-created'));
        }}
      />
    </div>
  );
}
