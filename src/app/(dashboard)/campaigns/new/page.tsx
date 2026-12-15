'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Target, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { safeFetchJson } from '@/lib/utils/api-client';

export default function NewCampaignPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    country: 'United States',
    state: '',
    city: '',
    business_category: 'HVAC Contractors',
    target_leads: 100,
    minimum_score: 50,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await safeFetchJson<{ id: string }>('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!res.ok || !res.data) {
        throw new Error(res.error || 'Failed to create campaign');
      }

      router.push(`/campaigns/${res.data.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred while saving the campaign';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/campaigns">
          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            Create Discovery Campaign
          </h1>
          <p className="text-xs text-slate-400">
            Configure geographic and scoring filters for local HVAC contractor discovery.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/40">
              <Target className="h-4 w-4" />
            </div>
            <div>
              <CardTitle>Campaign Parameters</CardTitle>
              <CardDescription>
                Define the targeting rules and volume thresholds for this batch.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="rounded-lg bg-rose-950/60 border border-rose-800 p-3 text-xs text-rose-300">
                {error}
              </div>
            )}

            <Input
              label="Campaign Name *"
              required
              placeholder="e.g. Dallas-Fort Worth HVAC Acquisition Q2"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Input
                  label="Business Category *"
                  required
                  list="business-categories"
                  placeholder={
                    formData.country === 'India'
                      ? 'e.g. Dental Clinics, Real Estate, Interior Designers'
                      : 'e.g. HVAC Contractors, Roofing Contractors'
                  }
                  value={formData.business_category}
                  onChange={(e) =>
                    setFormData({ ...formData, business_category: e.target.value })
                  }
                  helperText="Type any niche (HVAC, Dental, Real Estate, Salon, Coaching, etc.)"
                />
                <datalist id="business-categories">
                  <option value="HVAC Contractors" />
                  <option value="Roofing Contractors" />
                  <option value="Plumbing Contractors" />
                  <option value="Dental Clinics" />
                  <option value="Real Estate Developers" />
                  <option value="Interior Designers" />
                  <option value="Beauty Salons & Spas" />
                  <option value="Restaurants & Cafes" />
                  <option value="Gyms & Fitness Centers" />
                  <option value="Coaching Institutes" />
                  <option value="Solar Energy Companies" />
                  <option value="Architecture Firms" />
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Country *
                </label>
                <select
                  aria-label="Target Country"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500/80 focus:outline-none cursor-pointer"
                >
                  <option value="India">India (IN)</option>
                  <option value="United States">United States (US)</option>
                  <option value="United Kingdom">United Kingdom (UK)</option>
                  <option value="Canada">Canada (CA)</option>
                  <option value="Australia">Australia (AU)</option>
                  <option value="United Arab Emirates">United Arab Emirates (UAE)</option>
                </select>
                <p className="text-[11px] text-slate-500">
                  Supports live Google Maps discovery in India &amp; worldwide.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Target State"
                placeholder={
                  formData.country === 'India'
                    ? 'e.g. Delhi, Maharashtra, Uttar Pradesh, Karnataka'
                    : 'e.g. Texas or TX'
                }
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
              />

              <Input
                label="Target City / Metro"
                placeholder={
                  formData.country === 'India'
                    ? 'e.g. Noida, Mumbai, Bengaluru, Jaipur'
                    : 'e.g. Dallas'
                }
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Target Lead Volume (1 - 10,000)"
                type="number"
                min={1}
                max={10000}
                required
                value={formData.target_leads}
                onChange={(e) =>
                  setFormData({ ...formData, target_leads: Number(e.target.value) })
                }
              />

              <Input
                label="Minimum Lead Score (0 - 100)"
                type="number"
                min={0}
                max={100}
                required
                value={formData.minimum_score}
                onChange={(e) =>
                  setFormData({ ...formData, minimum_score: Number(e.target.value) })
                }
                helperText="Prospects below this score require manual approval"
              />
            </div>

            <div className="pt-4 border-t border-slate-800/80 flex items-center justify-end gap-3">
              <Link href="/campaigns">
                <Button type="button" variant="outline" disabled={isLoading}>
                  Cancel
                </Button>
              </Link>
              <Button type="submit" isLoading={isLoading} className="gap-2">
                <Sparkles className="h-4 w-4" />
                Initialize Campaign
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
