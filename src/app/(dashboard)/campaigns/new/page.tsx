'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Target, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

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
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to create campaign');
      }

      router.push(`/campaigns/${json.data.id}`);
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
              <Input
                label="Business Category *"
                required
                value={formData.business_category}
                onChange={(e) =>
                  setFormData({ ...formData, business_category: e.target.value })
                }
                helperText="Primary niche for prospecting (default: HVAC Contractors)"
              />

              <Input
                label="Country *"
                required
                value={formData.country}
                disabled
                helperText="Fixed to United States for initial launch"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Target State"
                placeholder="e.g. Texas or TX"
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
              />

              <Input
                label="Target City / Metro"
                placeholder="e.g. Dallas"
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
