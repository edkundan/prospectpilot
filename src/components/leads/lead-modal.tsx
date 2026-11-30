'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Campaign, LeadStatus, WebsiteStatus } from '@/types';
import { safeFetchJson } from '@/lib/utils/api-client';

interface LeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  campaigns?: Campaign[];
  defaultCampaignId?: string;
}

export function LeadModal({
  isOpen,
  onClose,
  onSuccess,
  campaigns = [],
  defaultCampaignId,
}: LeadModalProps) {
  const [formData, setFormData] = useState({
    business_name: '',
    website: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    country: 'United States',
    category: 'HVAC Contractors',
    campaign_id: defaultCampaignId || '',
    lead_status: 'New' as LeadStatus,
    website_status: 'unknown' as WebsiteStatus,
    lead_score: 50,
    notes: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultCampaignId) {
      setFormData((prev) => ({ ...prev, campaign_id: defaultCampaignId }));
    }
  }, [defaultCampaignId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const payload = {
        ...formData,
        campaign_id: formData.campaign_id || null,
        lead_score: Number(formData.lead_score),
      };

      const res = await safeFetchJson('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(res.error || 'Failed to create lead');
      }

      // Reset form
      setFormData({
        business_name: '',
        website: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        country: 'United States',
        category: 'HVAC Contractors',
        campaign_id: defaultCampaignId || '',
        lead_status: 'New',
        website_status: 'unknown',
        lead_score: 50,
        notes: '',
      });

      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const campaignOptions = [
    { label: 'None (Standalone Lead)', value: '' },
    ...campaigns.map((c) => ({ label: c.name, value: c.id })),
  ];

  const statusOptions: { label: string; value: LeadStatus }[] = [
    { label: 'New', value: 'New' },
    { label: 'Analyzing', value: 'Analyzing' },
    { label: 'Qualified', value: 'Qualified' },
    { label: 'Contacted', value: 'Contacted' },
    { label: 'Interested', value: 'Interested' },
    { label: 'Not Interested', value: 'Not Interested' },
    { label: 'Converted', value: 'Converted' },
    { label: 'Disqualified', value: 'Disqualified' },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Manual HVAC Lead"
      description="Register a verified local business. Normalized domain duplicate checks will be applied automatically."
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg bg-rose-950/60 border border-rose-800/80 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Business Name *"
            required
            placeholder="e.g. Apex Heating & Air"
            value={formData.business_name}
            onChange={(e) => setFormData({ ...formData, business_name: e.target.value })}
          />

          <Input
            label="Website"
            placeholder="e.g. apexheatingair.com"
            helperText="Normalized automatically for deduplication"
            value={formData.website}
            onChange={(e) => setFormData({ ...formData, website: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Phone"
            placeholder="e.g. (555) 234-5678"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          />

          <Input
            label="Business Email"
            type="email"
            placeholder="e.g. service@apexheatingair.com"
            helperText="Used for cold email outreach"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
        </div>

        <Select
          label="Target Campaign"
          options={campaignOptions}
          value={formData.campaign_id}
          onChange={(e) => setFormData({ ...formData, campaign_id: e.target.value })}
        />

        <Input
          label="Street Address"
          placeholder="e.g. 1204 Industrial Blvd, Suite 200"
          value={formData.address}
          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
        />

        <div className="grid grid-cols-3 gap-3">
          <Input
            label="City"
            placeholder="Dallas"
            value={formData.city}
            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
          />

          <Input
            label="State"
            placeholder="TX"
            value={formData.state}
            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
          />

          <Input
            label="Country"
            value={formData.country}
            disabled
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input
            label="Category"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          />

          <Select
            label="Initial Status"
            options={statusOptions}
            value={formData.lead_status}
            onChange={(e) =>
              setFormData({ ...formData, lead_status: e.target.value as LeadStatus })
            }
          />

          <Input
            label="Lead Score (0-100)"
            type="number"
            min={0}
            max={100}
            value={formData.lead_score}
            onChange={(e) => setFormData({ ...formData, lead_score: Number(e.target.value) })}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Notes / Observations
          </label>
          <textarea
            rows={3}
            placeholder="Initial observation, service areas, emergency hours, website observation..."
            className="w-full rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/80 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-slate-800/80">
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            Create Lead
          </Button>
        </div>
      </form>
    </Modal>
  );
}
