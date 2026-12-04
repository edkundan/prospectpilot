export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';

export type LeadStatus =
  | 'New'
  | 'Analyzing'
  | 'Qualified'
  | 'Contacted'
  | 'Interested'
  | 'Not Interested'
  | 'Converted'
  | 'Disqualified';

export type WebsiteStatus = 'live' | 'down' | 'invalid' | 'unknown';

export interface Profile {
  id: string;
  full_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Campaign {
  id: string;
  user_id: string;
  name: string;
  country: string;
  state: string | null;
  city: string | null;
  business_category: string;
  target_leads: number;
  minimum_score: number;
  status: CampaignStatus;
  created_at: string;
  updated_at: string;
  // Computed / joined fields
  leads_count?: number;
  qualified_count?: number;
}

export interface SocialChannel {
  url: string;
  followers?: number;
  handle?: string;
}

export interface GoogleReviewPresence {
  rating: number;
  reviewsCount: number;
  placeUrl?: string;
}

export interface SocialPresence {
  facebook?: SocialChannel | null;
  instagram?: SocialChannel | null;
  linkedin?: SocialChannel | null;
  google?: GoogleReviewPresence | null;
}

export interface AgencyServiceRecommendation {
  id: string;
  name: string;
  category: 'lead_gen' | 'web_conversion' | 'seo_reputation' | 'automation';
  reason: string;
  monthlyValueEstimate: string;
}

export type LeadPriority = '1st' | '2nd' | '3rd';

export interface Lead {
  id: string;
  user_id: string;
  campaign_id: string | null;
  business_name: string;
  website: string | null;
  normalized_domain: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string;
  category: string;
  source: string;
  website_status: WebsiteStatus;
  lead_score: number;
  lead_status: LeadStatus;
  priority?: LeadPriority | null;
  owner_name?: string | null;
  remark?: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  social_presence?: SocialPresence | null;
  contact_page_url?: string | null;
  recommended_services?: string[];
  recommended_service_details?: AgencyServiceRecommendation[];
  campaign?: {
    id: string;
    name: string;
  } | null;
}

export interface AuditFinding {
  id: string;
  category: 'booking' | 'conversion' | 'technical' | 'seo' | 'reputation';
  title: string;
  description: string;
  passed: boolean;
  impact: 'high' | 'medium' | 'low';
  opportunityPitch: string;
}

export interface WebsiteAuditReport {
  website: string;
  statusCode?: number;
  responseTimeMs: number;
  sslValid: boolean;
  hasMobileViewport: boolean;
  hasClickToCall: boolean;
  hasEmergencyCta: boolean;
  hasOnlineBooking: boolean;
  bookingSystemDetected?: string | null;
  hasChatWidget: boolean;
  chatSystemDetected?: string | null;
  hasReviewsWidget: boolean;
  hasFinancingCallout: boolean;
  title?: string;
  metaDescription?: string;
  h1Tag?: string;
  
  // Computed scores
  websiteHealthScore: number;     // 0-100 (high = technically well configured)
  opportunityScore: number;       // 0-100 (high = huge gap / pitch opportunity for digital agency)
  opportunityLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  recommendedAngles: string[];    // Actionable agency outreach angles
  findings: AuditFinding[];
}

export interface LeadAudit {
  id: string;
  lead_id: string;
  website: string | null;
  audit_results: WebsiteAuditReport | Record<string, unknown>;
  opportunity_score: number;
  created_at: string;
  lead?: {
    id: string;
    business_name: string;
    city: string | null;
    state: string | null;
    phone: string | null;
    email?: string | null;
    lead_status: LeadStatus;
  } | null;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  user_id: string;
  activity_type: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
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

export interface DashboardMetrics {
  totalLeads: number;
  qualifiedLeads: number;
  activeCampaigns: number;
  leadsAwaitingReview: number;
  recentCampaigns: Campaign[];
  recentLeads: Lead[];
  recentActivities: LeadActivity[];
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type OutreachStatus = 'draft' | 'approved' | 'rejected' | 'sent';

export type OutreachTemplateType =
  | 'after_hours_booking'
  | 'mobile_emergency_cta'
  | 'ai_receptionist'
  | 'full_conversion_audit';

export interface OutreachDraft {
  id: string;
  lead_id: string;
  user_id?: string | null;
  campaign_id?: string | null;
  template_type: OutreachTemplateType;
  subject: string;
  body: string;
  status: OutreachStatus;
  human_reviewer_notes?: string | null;
  audit_opportunity_summary?: string | null;
  personalization_tags: Record<string, string>;
  created_at: string;
  updated_at: string;
  approved_at?: string | null;
  recipient_email?: string | null;
  lead?: {
    id: string;
    business_name: string;
    website: string | null;
    city: string | null;
    state: string | null;
    phone: string | null;
    email?: string | null;
    lead_score: number;
    lead_status: LeadStatus;
  } | null;
}

export type FollowUpStatus = 'pending' | 'completed' | 'cancelled' | 'snoozed';

export interface FollowUpTask {
  id: string;
  lead_id: string;
  user_id?: string | null;
  outreach_draft_id?: string | null;
  sequence_step: number;
  title: string;
  scheduled_at: string;
  status: FollowUpStatus;
  notes?: string | null;
  completed_at?: string | null;
  created_at: string;
  lead?: {
    id: string;
    business_name: string;
    website: string | null;
    city: string | null;
    state: string | null;
    phone: string | null;
    email?: string | null;
    lead_status: LeadStatus;
  } | null;
}

export type ReplySentiment =
  | 'interested'
  | 'question'
  | 'objection'
  | 'not_interested'
  | 'unsubscribe';

export interface LeadReply {
  id: string;
  lead_id: string;
  user_id?: string | null;
  channel: string;
  sentiment: ReplySentiment;
  reply_text: string;
  suggested_response?: string | null;
  received_at: string;
  created_at: string;
  lead?: {
    id: string;
    business_name: string;
    city: string | null;
    state: string | null;
    lead_status: LeadStatus;
  } | null;
}

export interface FunnelStageData {
  stage: string;
  count: number;
  percentage: number;
}

export interface AnalyticsData {
  totalLeads: number;
  auditedLeads: number;
  qualifiedLeads: number;
  contactedLeads: number;
  interestedLeads: number;
  convertedLeads: number;
  disqualifiedLeads: number;
  auditCoverageRate: number;
  qualificationRate: number;
  contactRate: number;
  responseRate: number;
  conversionRate: number;
  funnelStages: FunnelStageData[];
  opportunityPriorityDistribution: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  sentimentDistribution: Record<ReplySentiment, number>;
  pendingFollowUpsCount: number;
  campaignPerformance: Array<{
    id: string;
    name: string;
    totalLeads: number;
    qualifiedLeads: number;
    contactedLeads: number;
    convertedLeads: number;
    conversionRate: number;
  }>;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
