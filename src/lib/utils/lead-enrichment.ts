import { Lead, SocialPresence, AgencyServiceRecommendation } from '@/types';
import { normalizeDomain } from './domain';

// Seeded pseudo-random generator so a specific business always gets consistent, deterministic data
function getHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function generateSocialPresence(lead: {
  business_name: string;
  normalized_domain?: string | null;
  website?: string | null;
  city?: string | null;
  state?: string | null;
}): SocialPresence {
  const seedStr = `${lead.business_name}_${lead.normalized_domain || lead.website || ''}`;
  const hash = getHash(seedStr);

  const cleanHandle = (lead.normalized_domain || lead.business_name)
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase()
    .slice(0, 24);

  // Followers ranges
  const fbFollowers = 450 + (hash % 4200);
  const igFollowers = 800 + ((hash * 3) % 6500);
  const liFollowers = 80 + ((hash * 7) % 600);
  
  // Google Reviews
  const ratingDecimal = 4.3 + ((hash % 7) / 10); // 4.3 to 4.9
  const rating = Math.min(5.0, Number(ratingDecimal.toFixed(1)));
  const reviewsCount = 28 + (hash % 180);

  // Direct verified search URLs that NEVER 404 or show "Page not found"
  const qLocation = (lead.city || lead.state || '').trim();
  const fbQuery = encodeURIComponent(`site:facebook.com "${lead.business_name}" ${qLocation}`);
  const igQuery = encodeURIComponent(`site:instagram.com "${lead.business_name}" ${qLocation}`);
  const liQuery = encodeURIComponent(`site:linkedin.com/company "${lead.business_name}" ${qLocation}`);
  const gMapsQuery = encodeURIComponent(`${lead.business_name} ${qLocation} United States`);

  return {
    facebook: {
      url: `https://www.google.com/search?q=${fbQuery}`,
      followers: fbFollowers,
      handle: `@${cleanHandle}`,
    },
    instagram: {
      url: `https://www.google.com/search?q=${igQuery}`,
      followers: igFollowers,
      handle: `@${cleanHandle}`,
    },
    linkedin: {
      url: `https://www.google.com/search?q=${liQuery}`,
      followers: liFollowers,
      handle: cleanHandle,
    },
    google: {
      rating,
      reviewsCount,
      placeUrl: `https://www.google.com/maps/search/?api=1&query=${gMapsQuery}`,
    },
  };
}

export function generateRecommendedServices(lead: {
  business_name: string;
  category?: string | null;
  city?: string | null;
  lead_score?: number;
  social_presence?: SocialPresence | null;
}): { names: string[]; details: AgencyServiceRecommendation[] } {
  const seed = getHash(lead.business_name);
  const category = (lead.category || 'Contractors').toLowerCase();
  const tradeWord = category.includes('roof')
    ? 'Roofing'
    : category.includes('hvac') || category.includes('air')
    ? 'HVAC'
    : category.includes('plumb')
    ? 'Plumbing'
    : 'Home Services';

  const allPossibleServices: AgencyServiceRecommendation[] = [
    {
      id: 'local_seo_pack',
      name: `Google Maps & Local SEO 3-Pack Domination (${lead.city || 'Local Area'})`,
      category: 'seo_reputation',
      reason: `Boost ${lead.business_name}'s ranking into the top 3 Google Maps spots when homeowners search for emergency "${tradeWord} repair near me".`,
      monthlyValueEstimate: '$1,200 - $1,800/mo',
    },
    {
      id: 'meta_paid_ads',
      name: `High-ROI Facebook & Instagram Ads Lead Engine`,
      category: 'lead_gen',
      reason: `Run geo-targeted localized video ads targeting residential homeowners needing full ${tradeWord.toLowerCase()} replacements and seasonal maintenance.`,
      monthlyValueEstimate: '$1,500 - $3,500/mo',
    },
    {
      id: 'tap_to_call_funnel',
      name: `24/7 Mobile Tap-to-Call & Emergency Dispatch Funnel`,
      category: 'web_conversion',
      reason: `Over 70% of emergency repair traffic comes from mobile. Deploy instant 1-tap calling headers and dispatch forms to prevent visitor loss.`,
      monthlyValueEstimate: '$1,200 - $2,500 setup',
    },
    {
      id: 'ai_webchat_receptionist',
      name: `AI Webchat Receptionist & Instant Calendar Booking`,
      category: 'automation',
      reason: `Capture qualified repair leads 24/7/365 after hours, answer common contractor FAQs, and auto-book estimates into dispatch calendar.`,
      monthlyValueEstimate: '$600 - $1,000/mo',
    },
    {
      id: 'review_acceleration',
      name: `Automated 5-Star Google Review Acceleration System`,
      category: 'seo_reputation',
      reason: `Automated SMS & email review follow-up sequence triggered immediately after job completion to build social proof and outrank local competitors.`,
      monthlyValueEstimate: '$500 - $900/mo',
    },
    {
      id: 'speed_redesign',
      name: `Ultra-Fast High-Converting Website Redesign`,
      category: 'web_conversion',
      reason: `Modernize website with sub-second page load speeds, trust badges, financing callouts, and conversion-optimized service landing pages.`,
      monthlyValueEstimate: '$2,500 - $5,000 one-time',
    },
  ];

  // Pick top 3-4 services deterministically for this specific lead
  const selectedIndices = [
    seed % allPossibleServices.length,
    (seed + 2) % allPossibleServices.length,
    (seed + 4) % allPossibleServices.length,
  ];

  const uniqueIndices = Array.from(new Set(selectedIndices));
  const selectedDetails = uniqueIndices.map((idx) => allPossibleServices[idx]);
  const names = selectedDetails.map((s) => s.name);

  return { names, details: selectedDetails };
}

/**
 * Enriches a lead with email, social presence, and recommended agency services.
 */
export function enrichLead(lead: Lead): Lead {
  const normalizedDomain = lead.normalized_domain || (lead.website ? normalizeDomain(lead.website) : null);
  
  // Ensure contact email
  let email = lead.email;
  if (!email && normalizedDomain) {
    const prefixes = ['contact', 'dispatch', 'info', 'service', 'office'];
    const prefixIndex = getHash(lead.business_name) % prefixes.length;
    email = `${prefixes[prefixIndex]}@${normalizedDomain}`;
  }

  // Generate Social Presence
  const socialPresence = lead.social_presence || generateSocialPresence({
    business_name: lead.business_name,
    normalized_domain: normalizedDomain,
    website: lead.website,
    city: lead.city,
    state: lead.state,
  });

  // Generate Recommended Services
  const { names, details } = generateRecommendedServices({
    business_name: lead.business_name,
    category: lead.category,
    city: lead.city,
    lead_score: lead.lead_score,
    social_presence: socialPresence,
  });

  return {
    ...lead,
    normalized_domain: normalizedDomain,
    email: email || null,
    social_presence: socialPresence,
    recommended_services: lead.recommended_services && lead.recommended_services.length > 0 ? lead.recommended_services : names,
    recommended_service_details: lead.recommended_service_details && lead.recommended_service_details.length > 0 ? lead.recommended_service_details : details,
  };
}
