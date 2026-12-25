export interface DiscoveryCriteria {
  campaignId: string;
  country: string;
  state?: string | null;
  city?: string | null;
  businessCategory: string;
  targetCount: number;
  minimumScore?: number;
  offset?: number;
  existingCount?: number;
  onProgress?: (message: string, batchRecords?: RawBusinessRecord[]) => Promise<void> | void;
}

export interface RawBusinessRecord {
  businessName: string;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string;
  category?: string;
  source: string;
  metadata?: Record<string, unknown>;
}

export interface IDiscoveryProvider {
  /**
   * Unique identifier of the provider (e.g., 'places_api', 'data_axle', 'manual')
   */
  readonly id: string;

  /**
   * Human readable name
   */
  readonly name: string;

  /**
   * Checks whether required provider credentials and configurations are active
   */
  isConfigured(): boolean;

  /**
   * Discovers raw candidate businesses based on geographical and categorical criteria.
   * Note: Only compliant, authorized business APIs are supported.
   */
  discover(criteria: DiscoveryCriteria): Promise<RawBusinessRecord[]>;
}

export interface DiscoveryJobStatus {
  id: string;
  campaignId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'requires_provider';
  provider: string;
  recordsFound: number;
  recordsInserted: number;
  duplicatesSkipped: number;
  errors: string[];
  message: string;
  startedAt: string;
  completedAt?: string;
}
