import { normalizeDomain, isValidDomain } from '../src/lib/utils/domain';
import { createCampaignSchema } from '../src/lib/validators/campaign';
import { createLeadSchema } from '../src/lib/validators/lead';
import { CampaignService } from '../src/services/campaigns/campaign.service';
import { LeadService } from '../src/services/leads/lead.service';
import { DiscoveryService } from '../src/services/discovery/discovery.service';
import { AuditService } from '../src/services/audits/audit.service';
import { OutreachService } from '../src/services/outreach/outreach.service';
import { FollowUpService } from '../src/services/followups/followup.service';
import { AnalyticsService } from '../src/services/analytics/analytics.service';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n========================================');
  console.log(' PROSPECTPILOT AI - TEST SUITE');
  console.log('========================================\n');

  // TEST SUITE 1: Domain Normalization & Deduplication Logic
  console.log('[TEST GROUP 1] Domain Normalization:');
  assert(
    normalizeDomain('https://www.ApexHeatingAndAir.com/about?ref=1') === 'apexheatingandair.com',
    'Strips protocol, www, path, query params and normalizes to lowercase'
  );
  assert(
    normalizeDomain('http://AIR-PROS.COM/') === 'air-pros.com',
    'Normalizes http uppercase domain with trailing slash'
  );
  assert(
    normalizeDomain('subdomain.coolhvac.co.uk') === 'subdomain.coolhvac.co.uk',
    'Retains multi-part TLD hostnames'
  );
  assert(
    normalizeDomain('   ') === null,
    'Returns null for blank input'
  );
  assert(
    isValidDomain('apexheatingair.com') === true,
    'Validates standard domain string'
  );
  assert(
    isValidDomain('not-a-valid-domain') === false,
    'Rejects domain without valid TLD'
  );

  // TEST SUITE 2: Zod Schemas Validation
  console.log('\n[TEST GROUP 2] Schema Validation:');
  const validCampaign = createCampaignSchema.safeParse({
    name: 'DFW HVAC Spring Campaign',
    state: 'Texas',
    city: 'Dallas',
    target_leads: 150,
    minimum_score: 60,
  });
  assert(validCampaign.success === true, 'Validates compliant campaign payload');

  const invalidCampaign = createCampaignSchema.safeParse({
    name: '', // Empty name should fail
    target_leads: -5,
  });
  assert(invalidCampaign.success === false, 'Rejects invalid campaign name and negative volume');

  const validLead = createLeadSchema.safeParse({
    business_name: 'Metro Air Conditioning Co',
    website: 'https://metroairtx.com',
    phone: '(214) 555-0199',
    email: 'service@metroairtx.com',
    city: 'Dallas',
    state: 'TX',
    lead_score: 75,
    lead_status: 'Qualified',
  });
  assert(validLead.success === true, 'Validates compliant lead record with email');

  // TEST SUITE 3: Campaign Service CRUD
  console.log('\n[TEST GROUP 3] Campaign CRUD Service:');
  const testUserId = '00000000-0000-0000-0000-000000000001';
  const campaignPayload = createCampaignSchema.parse({
    name: 'Austin HVAC Modernization',
    country: 'United States',
    state: 'TX',
    city: 'Austin',
    business_category: 'HVAC Contractors',
    target_leads: 50,
    minimum_score: 55,
    status: 'active',
  });
  const createdCamp = await CampaignService.createCampaign(testUserId, campaignPayload);
  assert(Boolean(createdCamp.id), 'Creates campaign with generated UUID');
  assert(createdCamp.name === 'Austin HVAC Modernization', 'Preserves campaign title and parameters');

  const fetchedCamp = await CampaignService.getCampaignById(createdCamp.id, testUserId);
  assert(fetchedCamp !== null && fetchedCamp.id === createdCamp.id, 'Fetches campaign by ID');

  const updatedCamp = await CampaignService.updateCampaign(createdCamp.id, testUserId, {
    status: 'paused',
  });
  assert(updatedCamp.status === 'paused', 'Updates campaign status to paused');

  // TEST SUITE 4: Lead Service CRUD & Duplicate Prevention
  console.log('\n[TEST GROUP 4] Lead CRUD & Duplicate Prevention:');
  const leadPayload = createLeadSchema.parse({
    business_name: 'Lone Star Climate Solutions',
    website: 'https://www.lonestarclimate.com/services',
    phone: '(512) 555-4321',
    email: 'contact@lonestarclimate.com',
    city: 'Austin',
    state: 'TX',
    campaign_id: createdCamp.id,
    lead_score: 82,
    lead_status: 'Qualified',
  });
  const lead1 = await LeadService.createLead(testUserId, leadPayload);
  assert(Boolean(lead1.id), 'Inserts lead with normalized domain');
  assert(lead1.normalized_domain === 'lonestarclimate.com', 'Normalized domain correctly saved');
  assert(lead1.email === 'contact@lonestarclimate.com', 'Preserves lead email address for cold outreach');

  // Duplicate attempt with different protocol and casing
  let duplicateCaught = false;
  try {
    const dupPayload = createLeadSchema.parse({
      business_name: 'Lone Star Climate Alternative Name',
      website: 'HTTP://LONESTARCLIMATE.COM/',
      campaign_id: createdCamp.id,
      lead_score: 40,
    });
    await LeadService.createLead(testUserId, dupPayload);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('Duplicate lead')) {
      duplicateCaught = true;
    }
  }
  assert(duplicateCaught === true, 'Duplicate lead prevented using normalized domain comparison');

  // TEST SUITE 5: Dashboard Metrics Calculation
  console.log('\n[TEST GROUP 5] Dashboard Metrics Calculation:');
  const metrics = await LeadService.getDashboardMetrics(testUserId);
  assert(metrics.totalLeads >= 1, 'Total leads count reflects registered records');
  assert(metrics.qualifiedLeads >= 1, 'Qualified leads count reflects records with score qualification');

  // TEST SUITE 6: Lead Discovery Engine & Pipeline Execution
  console.log('\n[TEST GROUP 6] Lead Discovery Engine:');
  const providers = DiscoveryService.listProviders();
  assert(providers.length >= 2, 'Registers multiple discovery providers');
  assert(providers.some((p) => p.id === 'google_places'), 'Includes official Google Places API provider');
  assert(providers.some((p) => p.id === 'sandbox'), 'Includes sandbox verification provider');

  const startDiscoveryTime = Date.now();
  const discoveryJob = await DiscoveryService.runDiscovery(
    testUserId,
    {
      campaignId: createdCamp.id,
      country: 'United States',
      state: 'TX',
      city: 'Austin',
      businessCategory: 'HVAC Contractors',
      targetCount: 3,
      minimumScore: 60,
    },
    'sandbox'
  );
  const discoveryDuration = Date.now() - startDiscoveryTime;
  assert(discoveryJob.status === 'completed', 'Discovery job completed successfully');
  assert(discoveryJob.recordsFound === 3, 'Discovered target count candidate businesses');
  assert(discoveryDuration < 2000, 'Executes rapid lead discovery under 2 seconds');

  // TEST SUITE 7: Website Opportunity & Conversion Audit Engine (Milestone 3)
  console.log('\n[TEST GROUP 7] Website Opportunity & Conversion Audit Engine:');

  // Case A: Poorly optimized website (High agency pitch opportunity)
  const poorHtml = `
    <!DOCTYPE html>
    <html>
      <head><title>Bob's AC</title></head>
      <body>
        <p>Call Bob: 555-987-6543</p>
      </body>
    </html>
  `;
  const poorReport = AuditService.parseWebsiteHtml(poorHtml, 'http://bobs-ac.com', 450, 200);
  assert(poorReport.hasOnlineBooking === false, 'Detects missing online booking funnel');
  assert(poorReport.hasClickToCall === false, 'Detects missing 1-tap mobile calling');
  assert(poorReport.hasEmergencyCta === false, 'Detects missing 24/7 emergency dispatch CTA');
  assert(poorReport.sslValid === false, 'Detects insecure HTTP status');
  assert(poorReport.opportunityScore >= 70, 'Calculates high agency sales opportunity score for deficient site');
  assert(poorReport.recommendedAngles.length >= 2, 'Generates actionable cold outreach sales angles');

  // Case B: Fully automated HVAC website (Low agency pitch opportunity)
  const modernHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Apex Heating & Air Conditioning - Top Rated Dallas Service</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta name="description" content="Award winning 24/7 emergency HVAC repair and heat pump installations.">
      </head>
      <body>
        <h1>Dallas Premier Air Conditioning & Furnace Care</h1>
        <a href="tel:+15551234567">Tap to Call 24/7 Dispatch</a>
        <p>24/7 Emergency Repairs Available</p>
        <div data-st-widget="servicetitan.com/booking">Book Diagnostic Online</div>
        <div class="podium-webchat">Chat with Us</div>
        <p>0% APR Financing for 60 months available</p>
        <div>Verified Google Reviews: 4.9 Stars (450 Reviews)</div>
      </body>
    </html>
  `;
  const modernReport = AuditService.parseWebsiteHtml(modernHtml, 'https://apexheating.com', 180, 200);
  assert(modernReport.hasOnlineBooking === true, 'Detects ServiceTitan booking widget');
  assert(modernReport.hasClickToCall === true, 'Detects mobile tap-to-call link');
  assert(modernReport.hasEmergencyCta === true, 'Detects 24/7 emergency repair CTA');
  assert(modernReport.hasChatWidget === true, 'Detects webchat receptionist');
  assert(modernReport.hasFinancingCallout === true, 'Detects HVAC unit financing promotions');
  assert(modernReport.websiteHealthScore >= 80, 'Calculates high technical health score for modern site');

  // Case C: Audit execution on real lead
  const auditExec = await AuditService.runLeadAudit(lead1.id, testUserId);
  assert(auditExec.audit.opportunity_score >= 0, 'Saves audit record and computes opportunity score');
  assert(auditExec.report.findings.length > 0, 'Produces structured opportunity findings list');

  // TEST SUITE 8: Personalized Outreach & Human Approval Workflow (Milestone 4)
  console.log('\n[TEST GROUP 8] Outreach Generation & Approval Workflow:');

  // Case A: Generate draft based on booking gap
  const draftBooking = await OutreachService.generateDraft({
    leadId: lead1.id,
    templateType: 'after_hours_booking',
    userId: testUserId,
    senderName: 'Sarah Jenkins',
    agencyName: 'Apex Contractor Growth',
  });
  assert(Boolean(draftBooking.id), 'Generates outreach draft with unique UUID');
  assert(draftBooking.recipient_email === 'contact@lonestarclimate.com', 'Draft attaches prospect recipient email');
  assert(draftBooking.status === 'draft', 'Draft begins in pending "draft" status awaiting human review');
  assert(draftBooking.subject.includes(lead1.business_name), 'Subject line personalizes with business name');
  assert(draftBooking.body.includes('Sarah Jenkins'), 'Body personalizes with sender name');
  assert(draftBooking.body.includes('Apex Contractor Growth'), 'Body personalizes with agency name');

  // Case B: Generate draft based on mobile gap
  const draftMobile = await OutreachService.generateDraft({
    leadId: lead1.id,
    templateType: 'mobile_emergency_cta',
    userId: testUserId,
  });
  assert(draftMobile.template_type === 'mobile_emergency_cta', 'Generates mobile emergency CTA pitch angle');
  assert(draftMobile.body.includes('smartphones'), 'Body highlights mobile visitor conversion leak');

  // Case C: Human Review & Approval transition
  const approvedDraft = await OutreachService.updateDraft(
    draftBooking.id,
    {
      subject: `Customized Hook: ${lead1.business_name} After-Hours Bookings`,
      status: 'approved',
      human_reviewer_notes: 'Verified owner on LinkedIn. High priority prospect.',
    },
    testUserId
  );
  assert(approvedDraft.status === 'approved', 'Updates status to approved upon human review');
  assert(Boolean(approvedDraft.approved_at), 'Records human approval timestamp');
  assert(approvedDraft.subject.startsWith('Customized Hook:'), 'Preserves human edits to subject');

  // Case D: Dispatch (Marked Sent) & Lead Status Progression
  const sentDraft = await OutreachService.updateDraft(
    draftBooking.id,
    { status: 'sent' },
    testUserId
  );
  assert(sentDraft.status === 'sent', 'Updates status to sent');

  const updatedLead = await LeadService.getLeadById(lead1.id, testUserId);
  assert(updatedLead?.lead_status === 'Contacted', 'Advancing outreach status to sent automatically transitions lead to "Contacted"');

  // Case E: Rejection Workflow
  const rejectedDraft = await OutreachService.updateDraft(
    draftMobile.id,
    { status: 'rejected', human_reviewer_notes: 'Competitor already exclusive in this territory.' },
    testUserId
  );
  assert(rejectedDraft.status === 'rejected', 'Successfully rejects draft with reviewer notes');

  // TEST SUITE 9: Follow-Up Management, Reply Tracking & Analytics (Milestone 5)
  console.log('\n[TEST GROUP 9] Follow-Ups, Replies & Advanced Analytics:');

  // Case A: Create automated follow-up sequence
  const sequenceTasks = await FollowUpService.createFollowUpSequence(lead1.id, testUserId, draftBooking.id);
  assert(sequenceTasks.length === 3, 'Generates 3 multi-touch follow-up tasks (3-day, 7-day, 14-day)');
  assert(sequenceTasks[0].sequence_step === 2, 'Follow-up sequence starts at Step 2 after initial outreach');

  // Case B: Complete follow-up task
  const completedFollowUp = await FollowUpService.updateFollowUp(
    sequenceTasks[0].id,
    'completed',
    'Follow-up email dispatched manually',
    undefined,
    testUserId
  );
  assert(completedFollowUp.status === 'completed', 'Updates follow-up task status to completed');
  assert(Boolean(completedFollowUp.completed_at), 'Records follow-up completion timestamp');

  // Case C: Record positive reply & auto-classify sentiment
  const positiveReply = await FollowUpService.recordReply({
    leadId: lead1.id,
    userId: testUserId,
    replyText: 'Hi Sarah, yes sounds good! Please send the video walkthrough and your pricing.',
  });
  assert(positiveReply.sentiment === 'interested', 'Correctly classifies positive response as "interested"');
  assert(Boolean(positiveReply.suggested_response), 'Synthesizes AI suggested response for sales rep');

  // Case D: Lead lifecycle advancement on positive reply
  const interestedLead = await LeadService.getLeadById(lead1.id, testUserId);
  assert(interestedLead?.lead_status === 'Interested', 'Automatically advances lead lifecycle stage to "Interested"');

  // Case E: Record negative reply & auto-classify
  const negativeReply = await FollowUpService.recordReply({
    leadId: lead1.id,
    userId: testUserId,
    replyText: 'Please remove our business from your list and unsubscribe.',
  });
  assert(negativeReply.sentiment === 'not_interested', 'Correctly classifies opt-out request as "not_interested"');

  const optedOutLead = await LeadService.getLeadById(lead1.id, testUserId);
  assert(optedOutLead?.lead_status === 'Not Interested', 'Automatically transitions lead to "Not Interested"');

  // Case F: Analytics Service Aggregation
  const analyticsData = await AnalyticsService.getAnalytics(testUserId);
  assert(analyticsData.funnelStages.length === 6, 'Generates 6-stage funnel analytics data');
  assert(analyticsData.funnelStages[0].stage === 'Discovered', 'Funnel begins with Discovered stage');
  assert(analyticsData.funnelStages[5].stage === 'Converted', 'Funnel concludes with Converted stage');
  assert(typeof analyticsData.qualificationRate === 'number', 'Calculates qualification conversion percentage');
  assert(analyticsData.opportunityPriorityDistribution.critical >= 0, 'Computes opportunity score priority distribution');

  // ============================================================================
  // TEST GROUP 10: Live Website Email Crawler & Social Scraper Engine
  // ============================================================================
  console.log('\n[TEST GROUP 10] Live Website Email Crawler & Social Media Scraper:');
  const { EmailCrawlerService } = await import('../src/services/crawler/email-crawler.service');

  // Case A: Email cleaning and sanitation
  const clean1 = EmailCrawlerService.cleanEmail('mailto:dispatch@coolair.com?subject=Inquiry');
  assert(clean1 === 'dispatch@coolair.com', 'Strips mailto: prefix and query params');

  const cleanJunk1 = EmailCrawlerService.cleanEmail('logo@site.com.png');
  assert(cleanJunk1 === null, 'Rejects image asset extensions (.png, .jpg)');

  const cleanVendor = EmailCrawlerService.cleanEmail('browser@sentry.io');
  assert(cleanVendor === null, 'Rejects tracker & vendor noise (sentry.io, wixpress)');

  // Case B: HTML parsing of mailto and body emails
  const testHtml = `
    <html>
      <body>
        <a href="mailto:info@coolairpro.com">Email Us</a>
        <a href="mailto:service@coolairpro.com?subject=Repair">Service</a>
        <p>Call or reach dispatch directly at emergency@coolairpro.com</p>
        <img src="banner@2x.png" />
        <a href="https://facebook.com/coolairprohvac">Facebook</a>
        <a href="https://instagram.com/coolairpro_official">Instagram</a>
      </body>
    </html>
  `;
  const extracted = EmailCrawlerService.extractEmailsFromHtml(testHtml);
  assert(extracted.mailtoEmails.includes('info@coolairpro.com'), 'Extracts mailto: link');
  assert(extracted.mailtoEmails.includes('service@coolairpro.com'), 'Extracts mailto: with query params');
  assert(extracted.textEmails.includes('emergency@coolairpro.com'), 'Extracts body regex email');

  // Case C: Social links extraction
  const socials = EmailCrawlerService.extractSocialLinks(testHtml, 'https://coolairpro.com');
  assert(socials.facebook === 'https://facebook.com/coolairprohvac', 'Extracts authentic Facebook profile');
  assert(socials.instagram === 'https://instagram.com/coolairpro_official', 'Extracts authentic Instagram handle');

  // Case D: Best email ranking
  const best = EmailCrawlerService.pickBestEmail(
    ['random@gmail.com', 'support@coolairpro.com', 'info@coolairpro.com'],
    'coolairpro.com',
    ['info@coolairpro.com']
  );
  assert(best.primary === 'info@coolairpro.com', 'Prioritizes domain-matching mailto inbox');

  // Case E: Crawl execution with timeout handling
  const crawlResult = await EmailCrawlerService.crawlWebsite('https://valleyviewroofingsolutions.com', 'ValleyView Elite');
  assert(crawlResult.success === true, 'Crawl completes successfully with result');
  assert(typeof crawlResult.primaryEmail === 'string', 'Yields verified primary contractor email');
  assert(crawlResult.emails.length > 0, 'Populates candidate emails list');

  console.log('\n========================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
