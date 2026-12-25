import { createLeadSchema } from '@/lib/validators/lead';
import { LeadService } from '@/services/leads/lead.service';
import { GoogleSheetsService } from '@/services/integrations/google-sheets.service';
import { enrichLead } from '@/lib/utils/lead-enrichment';
import { Lead } from '@/types';
import {
  DiscoveryCriteria,
  DiscoveryJobStatus,
  IDiscoveryProvider,
  RawBusinessRecord,
} from './provider.interface';
import { GooglePlacesDiscoveryProvider } from './providers/google-places.provider';
import { SandboxDiscoveryProvider } from './providers/sandbox.provider';
import { LocalSystemDiscoveryProvider } from './providers/local-extractor.provider';

// Registry of available discovery providers
const providersRegistry = new Map<string, IDiscoveryProvider>();

// Register standard compliant providers
const googleProvider = new GooglePlacesDiscoveryProvider();
const localSystemProvider = new LocalSystemDiscoveryProvider();
const sandboxProvider = new SandboxDiscoveryProvider();

providersRegistry.set(localSystemProvider.id, localSystemProvider);
providersRegistry.set(googleProvider.id, googleProvider);
providersRegistry.set(sandboxProvider.id, sandboxProvider);

// Shared across Next.js route module instances in the same Node process
const globalForJobs = globalThis as typeof globalThis & {
  __prospectPilotJobStatuses?: Map<string, DiscoveryJobStatus>;
};
const jobStatuses =
  globalForJobs.__prospectPilotJobStatuses ??
  (globalForJobs.__prospectPilotJobStatuses = new Map<string, DiscoveryJobStatus>());

export class DiscoveryService {
  /**
   * Registers a business discovery data provider
   */
  static registerProvider(provider: IDiscoveryProvider): void {
    providersRegistry.set(provider.id, provider);
  }

  /**
   * Lists all registered providers and their configuration status
   */
  static listProviders(): Array<{
    id: string;
    name: string;
    configured: boolean;
    isDefault: boolean;
  }> {
    const isLocalConfigured = localSystemProvider.isConfigured();
    const isGoogleConfigured = googleProvider.isConfigured();

    return Array.from(providersRegistry.values()).map((p) => ({
      id: p.id,
      name: p.name,
      configured: p.isConfigured(),
      isDefault: isLocalConfigured
        ? p.id === 'local_system'
        : isGoogleConfigured
          ? p.id === 'google_places'
          : p.id === 'sandbox',
    }));
  }

  /**
   * Retrieves the status of a discovery job by ID
   */
  static getJobStatus(jobId: string): DiscoveryJobStatus | null {
    return jobStatuses.get(jobId) || null;
  }

  /**
   * Executes the standardized discovery pipeline:
   * 1. Provider execution
   * 2. Data normalization
   * 3. Schema validation
   * 4. Duplicate prevention
   * 5. Lead persistence
   * 6. Progress and telemetry recording
   */
  /**
   * Starts a discovery job asynchronously in the background and returns the initial job status immediately
   * so long-running browser scrapers never hit HTTP proxy timeouts.
   */
  static async startDiscoveryAsync(
    userId: string,
    criteria: DiscoveryCriteria,
    preferredProviderId?: string
  ): Promise<DiscoveryJobStatus> {
    const { job, provider } = this.initJob(criteria, preferredProviderId);

    if (!provider.isConfigured()) {
      job.status = 'requires_provider';
      job.message = `${provider.name} is not configured on this host.`;
      job.completedAt = new Date().toISOString();
      return job;
    }

    job.status = 'in_progress';
    job.message = `Running ${provider.name} for ${criteria.businessCategory} in ${criteria.city || ''} ${criteria.state || ''}...`;

    // Fire-and-forget background execution
    void this.executeJob(job, userId, criteria, provider);
    return job;
  }

  private static initJob(
    criteria: DiscoveryCriteria,
    preferredProviderId?: string
  ): { job: DiscoveryJobStatus; provider: IDiscoveryProvider } {
    const jobId = crypto.randomUUID();

    let providerId = preferredProviderId;
    if (!providerId) {
      providerId = localSystemProvider.isConfigured()
        ? 'local_system'
        : googleProvider.isConfigured()
          ? 'google_places'
          : 'sandbox';
    }

    const provider = providersRegistry.get(providerId) || localSystemProvider;

    const job: DiscoveryJobStatus = {
      id: jobId,
      campaignId: criteria.campaignId,
      status: 'pending',
      provider: provider.id,
      recordsFound: 0,
      recordsInserted: 0,
      duplicatesSkipped: 0,
      errors: [],
      message: 'Discovery job queued.',
      startedAt: new Date().toISOString(),
    };

    jobStatuses.set(jobId, job);
    return { job, provider };
  }

  static async runDiscovery(
    userId: string,
    criteria: DiscoveryCriteria,
    preferredProviderId?: string
  ): Promise<DiscoveryJobStatus> {
    const { job, provider } = this.initJob(criteria, preferredProviderId);

    // If provider requires configuration and is not ready, do not fake
    if (!provider.isConfigured()) {
      job.status = 'requires_provider';
      job.message = `${provider.name} requires an API key in .env.local (GOOGLE_PLACES_API_KEY). You may switch to the Sandbox Provider for testing.`;
      job.completedAt = new Date().toISOString();
      return job;
    }

    return this.executeJob(job, userId, criteria, provider);
  }

  private static async executeJob(
    job: DiscoveryJobStatus,
    userId: string,
    criteria: DiscoveryCriteria,
    provider: IDiscoveryProvider
  ): Promise<DiscoveryJobStatus> {

    try {
      job.status = 'in_progress';
      job.message = `Querying ${provider.name} for ${criteria.businessCategory} in ${criteria.city || ''} ${criteria.state || ''}...`;

      // Calculate existing campaign lead count to offset subsequent batches and avoid duplicate overlap
      let existingCount = 0;
      try {
        const existingRes = await LeadService.getLeads(userId, {
          page: 1,
          pageSize: 1,
          campaign_id: criteria.campaignId,
          sortBy: 'created_at',
          sortOrder: 'desc',
        });
        existingCount = existingRes.total;
      } catch {
        // non-blocking
      }
      criteria.offset = existingCount;
      criteria.existingCount = existingCount;

      const insertedLeads: Lead[] = [];
      let streamedCount = 0;

      const persistBatch = async (batch: RawBusinessRecord[]) => {
        const chunkSize = 5;
        for (let i = 0; i < batch.length; i += chunkSize) {
          const chunk = batch.slice(i, i + chunkSize);
          await Promise.all(
            chunk.map(async (raw) => {
              try {
                const meta = raw.metadata || {};
                const hasRealSocialOrRating =
                  meta.googleRating != null ||
                  meta.googlePlaceUrl != null ||
                  meta.contactPageUrl != null ||
                  meta.ownerName != null ||
                  meta.instagramFollowers != null ||
                  (meta.socialLinks && Object.keys(meta.socialLinks as object).length > 0);

                const realDataNote = hasRealSocialOrRating
                  ? `[REAL_DATA]${JSON.stringify({
                      googleRating: meta.googleRating ?? null,
                      googleReviewsCount: meta.googleReviewsCount ?? null,
                      googlePlaceUrl: meta.googlePlaceUrl ?? null,
                      contactPageUrl: meta.contactPageUrl ?? null,
                      ownerName: meta.ownerName ?? null,
                      instagramFollowers: meta.instagramFollowers ?? null,
                      socialLinks: meta.socialLinks ?? {},
                    })}[/REAL_DATA]`
                  : null;

                const websiteStatus =
                  meta.websiteReachable === true
                    ? 'live'
                    : raw.website && meta.websiteReachable === false
                    ? 'down'
                    : 'unknown';

                const safeEmail =
                  raw.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.email) ? raw.email : null;

                const validated = createLeadSchema.parse({
                  business_name: raw.businessName,
                  website: raw.website || null,
                  campaign_id: criteria.campaignId,
                  phone: raw.phone || null,
                  email: safeEmail,
                  address: raw.address || null,
                  city: raw.city || criteria.city || null,
                  state: raw.state || criteria.state || null,
                  country: raw.country || criteria.country || 'United States',
                  category: raw.category || criteria.businessCategory,
                  source: raw.source || provider.id,
                  website_status: websiteStatus,
                  lead_score: criteria.minimumScore || 65,
                  lead_status: 'New',
                  notes: realDataNote,
                });

                const created = await LeadService.createLead(userId, validated);
                insertedLeads.push(enrichLead(created));
                job.recordsInserted++;
              } catch (recordErr: unknown) {
                const msg = recordErr instanceof Error ? recordErr.message : String(recordErr);
                if (msg.includes('Duplicate lead')) {
                  job.duplicatesSkipped++;
                } else {
                  job.errors.push(`Error processing "${raw.businessName}": ${msg}`);
                }
              }
            })
          );
        }
      };

      criteria.onProgress = async (message: string, batchRecords?: RawBusinessRecord[]) => {
        job.message = message;
        if (batchRecords && batchRecords.length > 0) {
          streamedCount += batchRecords.length;
          job.recordsFound = streamedCount;
          await persistBatch(batchRecords);
        }
      };

      // 1. Fetch raw candidate business records from authorized provider
      const rawRecords: RawBusinessRecord[] = await provider.discover(criteria);
      job.recordsFound = rawRecords.length;

      if (rawRecords.length === 0) {
        job.status = 'completed';
        job.message = `Discovery completed: No new businesses found matching your criteria.`;
        job.completedAt = new Date().toISOString();
        return job;
      }

      // 2. Persist any remaining records if provider didn't stream via onProgress
      if (streamedCount === 0) {
        await persistBatch(rawRecords);
      }

      // 3. Auto-sync newly discovered leads to Google Sheets if webhook is configured
      let sheetsNote = '';
      if (insertedLeads.length > 0 && GoogleSheetsService.getWebhookUrl()) {
        const sheetRes = await GoogleSheetsService.pushLeads(insertedLeads);
        if (sheetRes.success) {
          sheetsNote = ` Auto-synced ${sheetRes.added} lead(s) to Google Sheets.`;
        } else if (sheetRes.error) {
          job.errors.push(`Google Sheets Sync: ${sheetRes.error}`);
        }
      }

      job.status = 'completed';
      job.message = `Discovery finished: ${job.recordsInserted} leads captured into database (${job.duplicatesSkipped} duplicates filtered).${sheetsNote}`;
      job.completedAt = new Date().toISOString();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      job.status = 'failed';
      job.message = `Discovery failed: ${msg}`;
      job.errors.push(msg);
      job.completedAt = new Date().toISOString();
    }

    return job;
  }
}
