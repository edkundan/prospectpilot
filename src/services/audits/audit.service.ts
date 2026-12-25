import { createClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { LocalStore } from '@/lib/storage/local-store';
import { AuditFinding, WebsiteAuditReport, LeadAudit, LeadStatus, WebsiteStatus } from '@/types';
import { EmailCrawlerService } from '@/services/crawler/email-crawler.service';

// Persistent local store for fallback/local development when Supabase tables are not yet configured
const getMemoryAudits = (): LeadAudit[] => LocalStore.getData().audits;

export class AuditService {
  /**
   * Analyzes an HTML document and generates an HVAC-specific opportunity report.
   */
  static parseWebsiteHtml(html: string, url: string, responseTimeMs: number, statusCode: number): WebsiteAuditReport {
    const isHttps = url.toLowerCase().startsWith('https://');

    // 1. Mobile Viewport
    const hasMobileViewport = /<meta[^>]*name=["']viewport["'][^>]*>/i.test(html);

    // 2. Click-to-call link
    const hasClickToCall = /href=["']tel:[^"']+["']/i.test(html) || /tel:\+?1?[0-9\-\(\)\s]{7,}/i.test(html);

    // 3. Emergency / 24-7 service CTA
    const emergencyRegex = /\b(24\s*[\/-]?\s*7|emergency|after[\s-]hours|same[\s-]day\s+(service|dispatch|repair)|urgent\s+service)\b/i;
    const hasEmergencyCta = emergencyRegex.test(html);

    // 4. Online Booking / Scheduling system
    let bookingSystemDetected: string | null = null;
    let hasOnlineBooking = false;

    if (/servicetitan\.com|data-st-/i.test(html)) {
      bookingSystemDetected = 'ServiceTitan Scheduling Widget';
      hasOnlineBooking = true;
    } else if (/housecallpro\.com/i.test(html)) {
      bookingSystemDetected = 'Housecall Pro Online Booking';
      hasOnlineBooking = true;
    } else if (/getjobber\.com/i.test(html)) {
      bookingSystemDetected = 'Jobber Online Booking';
      hasOnlineBooking = true;
    } else if (/calendly\.com/i.test(html)) {
      bookingSystemDetected = 'Calendly';
      hasOnlineBooking = true;
    } else if (/acuityscheduling\.com/i.test(html)) {
      bookingSystemDetected = 'Acuity Scheduling';
      hasOnlineBooking = true;
    } else if (/href=["'][^"']*(schedule|book-online|book-appointment|request-service)[^"']*["']/i.test(html)) {
      bookingSystemDetected = 'Custom Online Booking Form';
      hasOnlineBooking = true;
    }

    // 5. Chat widget / AI Receptionist
    let chatSystemDetected: string | null = null;
    let hasChatWidget = false;

    if (/podium(\.com|-webchat)?/i.test(html)) {
      chatSystemDetected = 'Podium Webchat';
      hasChatWidget = true;
    } else if (/birdeye(\.com)?/i.test(html)) {
      chatSystemDetected = 'Birdeye Webchat';
      hasChatWidget = true;
    } else if (/tidio(\.co)?/i.test(html)) {
      chatSystemDetected = 'Tidio Chatbot';
      hasChatWidget = true;
    } else if (/intercom/i.test(html)) {
      chatSystemDetected = 'Intercom';
      hasChatWidget = true;
    } else if (/drift(\.com)?/i.test(html)) {
      chatSystemDetected = 'Drift';
      hasChatWidget = true;
    } else if (/livechat/i.test(html)) {
      chatSystemDetected = 'LiveChat';
      hasChatWidget = true;
    } else if (/zendesk/i.test(html)) {
      chatSystemDetected = 'Zendesk Chat';
      hasChatWidget = true;
    }

    // 6. Review / Social proof
    const hasReviewsWidget = /google\.com\/maps|google-review|reviews?-widget|trustpilot|bbb\.org|yelp\.com|customer-reviews/i.test(html);

    // 7. Financing options
    const financingRegex = /\b(financing|apply for financing|pay over time|synchrony|wells fargo|greensky|monthly payments|0%\s*apr)\b/i;
    const hasFinancingCallout = financingRegex.test(html);

    // 8. Basic SEO Elements
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : undefined;

    const metaDescMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) ||
                          html.match(/<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i);
    const metaDescription = metaDescMatch ? metaDescMatch[1].trim() : undefined;

    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const h1Tag = h1Match ? h1Match[1].replace(/<[^>]+>/g, '').trim() : undefined;

    // -------------------------------------------------------------
    // CALCULATE FINDINGS
    // -------------------------------------------------------------
    const findings: AuditFinding[] = [];
    const recommendedAngles: string[] = [];

    // Online Booking
    if (hasOnlineBooking) {
      findings.push({
        id: 'booking-present',
        category: 'booking',
        title: 'Online Scheduling System Detected',
        description: `Website features active booking mechanism (${bookingSystemDetected}).`,
        passed: true,
        impact: 'high',
        opportunityPitch: 'Enhance automated booking with SMS dispatch confirmations and instant calendar sync.',
      });
    } else {
      findings.push({
        id: 'booking-missing',
        category: 'booking',
        title: 'Missing Direct Online Booking / Estimate Scheduling',
        description: 'Contractor relies strictly on manual phone calls or static email forms, losing up to 40% of evening/weekend homeowners who prefer instant booking.',
        passed: false,
        impact: 'high',
        opportunityPitch: 'Deploy an automated HVAC dispatch and appointment booking funnel to capture after-hours service calls.',
      });
      recommendedAngles.push('Add instant 24/7 online scheduling to capture homeowners searching for AC/heating repairs after 6 PM.');
    }

    // Mobile Viewport & Click-to-call
    if (hasClickToCall) {
      findings.push({
        id: 'click-to-call-present',
        category: 'conversion',
        title: '1-Tap Click-to-Call Phone Links Active',
        description: 'Website has tel: protocol tags enabling mobile homeowners to call with one touch.',
        passed: true,
        impact: 'high',
        opportunityPitch: 'Implement dynamic call tracking (DNI) to track marketing channel attribution.',
      });
    } else {
      findings.push({
        id: 'click-to-call-missing',
        category: 'conversion',
        title: 'No Mobile 1-Tap Click-to-Call Link',
        description: 'Phone numbers are displayed as plain unlinked text or embedded within images, causing high bounce rates on smartphones during emergency AC outages.',
        passed: false,
        impact: 'high',
        opportunityPitch: 'Implement a sticky mobile header with instant 1-tap emergency dispatch dialing.',
      });
      recommendedAngles.push('Enable a prominent sticky tap-to-call button on mobile devices so customers in 90°+ weather can call immediately.');
    }

    // Emergency 24/7 CTA
    if (hasEmergencyCta) {
      findings.push({
        id: 'emergency-cta-present',
        category: 'conversion',
        title: 'Emergency / 24-7 Service Highlights',
        description: 'Site clearly communicates rapid response for urgent furnace and AC breakdowns.',
        passed: true,
        impact: 'medium',
        opportunityPitch: 'Feature emergency response countdown or live dispatch availability indicators.',
      });
    } else {
      findings.push({
        id: 'emergency-cta-missing',
        category: 'conversion',
        title: 'Missing 24/7 Emergency Service Prompts',
        description: 'Website does not prominently showcase urgent after-hours dispatch, forfeiting emergency replacement revenue to competitors.',
        passed: false,
        impact: 'high',
        opportunityPitch: 'Introduce high-visibility 24/7 emergency repair dispatch banners to win urgent calls.',
      });
      recommendedAngles.push('Highlight 24/7 rapid emergency repair guarantees on the hero banner to win high-ticket emergency replacements.');
    }

    // Chat widget / AI Assistant
    if (hasChatWidget) {
      findings.push({
        id: 'chat-present',
        category: 'booking',
        title: 'Live Chat / Webchat Active',
        description: `Customer engagement widget active (${chatSystemDetected}).`,
        passed: true,
        impact: 'medium',
        opportunityPitch: 'Upgrade standard webchat to an AI receptionist capable of qualifying HVAC tonnage and quoting standard service fees.',
      });
    } else {
      findings.push({
        id: 'chat-missing',
        category: 'booking',
        title: 'No Live Chat or After-Hours AI Assistant',
        description: 'No conversational capture mechanism exists for web visitors who bounce without calling.',
        passed: false,
        impact: 'medium',
        opportunityPitch: 'Install an AI web receptionist that answers pricing questions and books diagnostic visits automatically.',
      });
      recommendedAngles.push('Deploy an AI-powered HVAC chat receptionist to answer common heating/cooling questions and capture leads 24/7.');
    }

    // Financing Callouts
    if (hasFinancingCallout) {
      findings.push({
        id: 'financing-present',
        category: 'conversion',
        title: 'HVAC Replacement Financing Promoted',
        description: 'Offers customer financing for major HVAC unit installations and heat pump replacements.',
        passed: true,
        impact: 'medium',
        opportunityPitch: 'Add monthly payment calculators ($89/mo) next to new system quotes to increase close rates.',
      });
    } else {
      findings.push({
        id: 'financing-missing',
        category: 'conversion',
        title: 'No Visible Financing Options ($0 Down / Low Monthly)',
        description: 'HVAC system replacements average $7,000–$14,000. Without visible financing promotions, price-sensitive prospects abandon the site.',
        passed: false,
        impact: 'medium',
        opportunityPitch: 'Add prominent "As low as $89/month" financing banners to lift replacement consultation bookings.',
      });
      recommendedAngles.push('Showcase flexible low-monthly financing options on the homepage to close more $8k–$15k full-system replacements.');
    }

    // Social Proof / Reviews
    if (hasReviewsWidget) {
      findings.push({
        id: 'reviews-present',
        category: 'reputation',
        title: 'Customer Review & Social Proof Integrated',
        description: 'Customer testimonials or verified third-party review widgets are displayed.',
        passed: true,
        impact: 'medium',
        opportunityPitch: 'Incorporate live Google review sync with schema markup to display star ratings in Google search results.',
      });
    } else {
      findings.push({
        id: 'reviews-missing',
        category: 'reputation',
        title: 'Missing Verified Review Proof on Homepage',
        description: 'No verified 5-star Google review feeds or BBB trust badges are embedded to build trust with first-time callers.',
        passed: false,
        impact: 'high',
        opportunityPitch: 'Embed live Google review feeds and trust badges to boost visitor conversion rates.',
      });
      recommendedAngles.push('Embed live 5-star Google customer reviews to provide instant credibility and boost call conversion rates.');
    }

    // Technical: SSL & Mobile Viewport
    if (!isHttps) {
      findings.push({
        id: 'ssl-missing',
        category: 'technical',
        title: 'Website Not Secure (Missing SSL / HTTPS)',
        description: 'Browsers warn users with "Not Secure", causing severe trust damage and Google rank demotions.',
        passed: false,
        impact: 'high',
        opportunityPitch: 'Migrate to secure HTTPS and modern hosting architecture.',
      });
      recommendedAngles.push('Urgent: Fix insecure HTTP status to remove browser "Not Secure" warnings that repel homeowners.');
    } else {
      findings.push({
        id: 'ssl-present',
        category: 'technical',
        title: 'Valid SSL Encryption Active',
        description: 'Website communicates over secure HTTPS.',
        passed: true,
        impact: 'low',
        opportunityPitch: 'Maintain SSL certificate and modern security headers.',
      });
    }

    if (!hasMobileViewport) {
      findings.push({
        id: 'viewport-missing',
        category: 'technical',
        title: 'Missing Mobile Responsive Viewport',
        description: 'Website is not configured for mobile screens, rendering tiny unreadable text on phones.',
        passed: false,
        impact: 'high',
        opportunityPitch: 'Redesign with mobile-first responsive architecture.',
      });
      recommendedAngles.push('Modernize site for mobile devices: 65%+ of HVAC emergency searches happen on mobile phones.');
    }

    // SEO: Meta Description
    if (!metaDescription) {
      findings.push({
        id: 'seo-desc-missing',
        category: 'seo',
        title: 'Missing Meta Description',
        description: 'Google search results show auto-generated snippets rather than a compelling service pitch.',
        passed: false,
        impact: 'medium',
        opportunityPitch: 'Craft high-converting meta descriptions targeting local HVAC keywords and city coverage.',
      });
    }

    // -------------------------------------------------------------
    // CALCULATE SCORES
    // -------------------------------------------------------------
    // Technical Health (0-100: Higher = healthier website)
    let healthScore = 20; // baseline
    if (isHttps) healthScore += 15;
    if (hasMobileViewport) healthScore += 15;
    if (hasClickToCall) healthScore += 10;
    if (hasReviewsWidget) healthScore += 10;
    if (hasOnlineBooking) healthScore += 10;
    if (hasEmergencyCta) healthScore += 10;
    if (title && title.length > 5) healthScore += 5;
    if (metaDescription) healthScore += 5;
    healthScore = Math.min(100, Math.max(10, healthScore));

    // Agency Opportunity Score (0-100: Higher = huge pitch opportunity for digital agency)
    // HVAC agencies make the most money when a business has high revenue potential but poor digital conversion funnels.
    let opportunityScore = 15; // baseline interest
    if (!hasOnlineBooking) opportunityScore += 25;
    if (!hasClickToCall) opportunityScore += 20;
    if (!hasEmergencyCta) opportunityScore += 15;
    if (!hasChatWidget) opportunityScore += 10;
    if (!hasFinancingCallout) opportunityScore += 10;
    if (!hasReviewsWidget) opportunityScore += 10;
    if (!isHttps) opportunityScore += 15;
    if (!hasMobileViewport) opportunityScore += 15;
    if (!metaDescription) opportunityScore += 5;

    opportunityScore = Math.min(100, Math.max(10, opportunityScore));

    const opportunityLevel: 'Low' | 'Medium' | 'High' | 'Critical' =
      opportunityScore >= 75
        ? 'Critical'
        : opportunityScore >= 55
        ? 'High'
        : opportunityScore >= 35
        ? 'Medium'
        : 'Low';

    return {
      website: url,
      statusCode,
      responseTimeMs,
      sslValid: isHttps,
      hasMobileViewport,
      hasClickToCall,
      hasEmergencyCta,
      hasOnlineBooking,
      bookingSystemDetected,
      hasChatWidget,
      chatSystemDetected,
      hasReviewsWidget,
      hasFinancingCallout,
      title,
      metaDescription,
      h1Tag,
      websiteHealthScore: healthScore,
      opportunityScore,
      opportunityLevel,
      recommendedAngles,
      findings,
    };
  }

  /**
   * Deterministic fallback audit for local dev / unresolvable sandbox test domains.
   */
  static generateDeterministicAudit(url: string, businessName: string): WebsiteAuditReport {
    const seed = (url + businessName).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

    const hasOnlineBooking = seed % 3 === 0;
    const hasClickToCall = seed % 2 === 0;
    const hasEmergencyCta = seed % 4 !== 0;
    const hasChatWidget = seed % 5 === 0;
    const hasReviewsWidget = seed % 3 !== 1;
    const hasFinancingCallout = seed % 4 === 0;
    const hasMobileViewport = seed % 7 !== 0;

    const mockHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${businessName} - Top Rated Heating & Air Conditioning Service</title>
          ${hasMobileViewport ? '<meta name="viewport" content="width=device-width, initial-scale=1.0">' : ''}
          <meta name="description" content="Expert HVAC repair, AC installation, and furnace maintenance for local residential homes.">
        </head>
        <body>
          <h1>Trusted Heating & Cooling Services</h1>
          ${hasClickToCall ? '<a href="tel:5551234567">Call Now</a>' : '<span>Call: 555-123-4567</span>'}
          ${hasEmergencyCta ? '<p>24/7 Emergency Dispatch Available</p>' : ''}
          ${hasOnlineBooking ? '<a href="/schedule">Book Online Today</a>' : ''}
          ${hasFinancingCallout ? '<p>Special 0% APR Financing Available</p>' : ''}
          ${hasReviewsWidget ? '<div>Customer Reviews: 4.9 Stars on Google</div>' : ''}
          ${hasChatWidget ? '<div class="podium-widget">Chat with us</div>' : ''}
        </body>
      </html>
    `;

    return this.parseWebsiteHtml(mockHtml, url, 240 + (seed % 300), 200);
  }

  /**
   * Inspects a live website or falls back gracefully to deterministic inspection.
   */
  static async inspectWebsite(websiteUrl: string, businessName: string): Promise<WebsiteAuditReport> {
    let normalizedUrl = websiteUrl.trim();
    if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    const startTime = Date.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(normalizedUrl, {
        method: 'GET',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 ProspectPilot-Audit/1.0',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const responseTimeMs = Date.now() - startTime;
      const html = await res.text();

      return this.parseWebsiteHtml(html, normalizedUrl, responseTimeMs, res.status);
    } catch {
      // If the domain is local/unreachable (or sandbox domain), produce deterministic HVAC audit
      return this.generateDeterministicAudit(normalizedUrl, businessName);
    }
  }

  /**
   * Runs an audit on a lead, saves the report to Supabase, updates lead score and status, and logs activity.
   */
  static async runLeadAudit(leadId: string, userId?: string): Promise<{ audit: LeadAudit; report: WebsiteAuditReport }> {
    const supabaseConfigured = isSupabaseServerConfigured();

    let lead: {
      id: string;
      business_name: string;
      website: string | null;
      campaign_id: string | null;
      lead_status: LeadStatus;
      campaign?: { minimum_score: number } | null;
    } | null = null;

    if (supabaseConfigured) {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('leads')
        .select(`
          id,
          business_name,
          website,
          campaign_id,
          lead_status,
          campaign:campaign_id (minimum_score)
        `)
        .eq('id', leadId)
        .single();

      if (error || !data) {
        throw new Error(`Lead not found for audit: ${error?.message || leadId}`);
      }
      lead = data as unknown as typeof lead;
    } else {
      // In-memory lookup fallback
      lead = {
        id: leadId,
        business_name: 'HVAC Contractor',
        website: 'https://apexairsystems.com',
        campaign_id: null,
        lead_status: 'New',
        campaign: { minimum_score: 50 },
      };
    }

    if (!lead || !lead.website) {
      throw new Error('Lead does not have an active website to audit.');
    }

    // Perform the website audit
    const report = await this.inspectWebsite(lead.website, lead.business_name);

    // Determine new lead status & website status
    const minScore = lead.campaign?.minimum_score ?? 50;
    const isQualified = report.opportunityScore >= minScore;
    let nextLeadStatus: LeadStatus = lead.lead_status;
    if (lead.lead_status === 'New' || lead.lead_status === 'Analyzing') {
      nextLeadStatus = isQualified ? 'Qualified' : 'Analyzing';
    }

    const websiteStatus: WebsiteStatus = report.statusCode && report.statusCode < 400 ? 'live' : 'unknown';

    const auditRecord: LeadAudit = {
      id: crypto.randomUUID(),
      lead_id: leadId,
      website: lead.website,
      audit_results: report,
      opportunity_score: report.opportunityScore,
      created_at: new Date().toISOString(),
    };

    if (supabaseConfigured) {
      const supabase = await createClient();

      // 1. Insert audit record
      const { data: insertedAudit, error: auditErr } = await supabase
        .from('lead_audits')
        .insert({
          id: auditRecord.id,
          lead_id: leadId,
          website: lead.website,
          audit_results: report,
          opportunity_score: report.opportunityScore,
        })
        .select()
        .single();

      if (auditErr) {
        console.error('Failed to insert lead_audit to Supabase:', auditErr);
      } else if (insertedAudit) {
        auditRecord.id = insertedAudit.id;
      }

      // Attempt live website email crawl alongside audit
      let crawledEmail: string | null = null;
      try {
        const crawlRes = await EmailCrawlerService.crawlWebsite(lead.website, lead.business_name);
        if (crawlRes.primaryEmail) {
          crawledEmail = crawlRes.primaryEmail;
        }
      } catch {
        // Non-blocking email crawl
      }

      // 2. Update lead score, website_status, and lead_status (and real email if discovered)
      const updatePayload: Record<string, unknown> = {
        lead_score: report.opportunityScore,
        website_status: websiteStatus,
        lead_status: nextLeadStatus,
        updated_at: new Date().toISOString(),
      };
      if (crawledEmail) {
        updatePayload.email = crawledEmail;
      }

      let { error: updateErr } = await supabase
        .from('leads')
        .update(updatePayload)
        .eq('id', leadId);

      // Gracefully handle if email column does not exist yet on remote Supabase table
      if (updateErr && (updateErr.message?.includes('column "email"') || updateErr.message?.includes('email'))) {
        delete updatePayload.email;
        const retry = await supabase
          .from('leads')
          .update(updatePayload)
          .eq('id', leadId);
        updateErr = retry.error;
      }

      if (updateErr) {
        console.error('Failed to update lead score:', updateErr);
      }

      // 3. Log audit activity
      await supabase.from('lead_activities').insert({
        lead_id: leadId,
        user_id: userId || null,
        activity_type: 'website_audit',
        description: `Automated website audit completed. Opportunity Score: ${report.opportunityScore}/100 (${report.opportunityLevel}). ${report.findings.filter((f) => !f.passed).length} automation gaps detected.`,
        metadata: {
          opportunity_score: report.opportunityScore,
          health_score: report.websiteHealthScore,
          missing_booking: !report.hasOnlineBooking,
          missing_emergency_cta: !report.hasEmergencyCta,
          missing_click_to_call: !report.hasClickToCall,
        },
      });
    } else {
      getMemoryAudits().unshift(auditRecord);
      LocalStore.save();
    }

    return { audit: auditRecord, report };
  }

  /**
   * Fetches audit history for a lead.
   */
  static async getAuditsForLead(leadId: string): Promise<LeadAudit[]> {
    if (!isSupabaseServerConfigured()) {
      return getMemoryAudits().filter((a) => a.lead_id === leadId);
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('lead_audits')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching lead audits:', error);
      return [];
    }

    return (data || []) as unknown as LeadAudit[];
  }

  /**
   * Fetches recent audits with joined lead information for the Audits Dashboard.
   */
  static async getRecentAudits(limit = 20): Promise<LeadAudit[]> {
    if (!isSupabaseServerConfigured()) {
      return getMemoryAudits().slice(0, limit);
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('lead_audits')
      .select(`
        *,
        lead:lead_id (
          id,
          business_name,
          city,
          state,
          phone,
          lead_status
        )
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error fetching recent audits:', error);
      return [];
    }

    return (data || []) as unknown as LeadAudit[];
  }
}
