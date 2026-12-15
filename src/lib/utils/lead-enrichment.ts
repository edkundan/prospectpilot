import { Lead, LeadPriority, SocialPresence, AgencyServiceRecommendation } from '@/types';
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
  country?: string | null;
  lead_score?: number;
  social_presence?: SocialPresence | null;
}): { names: string[]; details: AgencyServiceRecommendation[] } {
  const seed = getHash(lead.business_name);
  const category = (lead.category || 'Business').toLowerCase();
  const isIndia = (lead.country || '').toLowerCase().includes('india');

  const tradeWord = category.includes('roof')
    ? 'Roofing'
    : category.includes('hvac') || category.includes('air')
    ? 'HVAC'
    : category.includes('plumb')
    ? 'Plumbing'
    : lead.category || 'Local Business';

  const allPossibleServices: AgencyServiceRecommendation[] = [
    {
      id: 'local_seo_pack',
      name: `Google Maps & Local SEO 3-Pack Domination (${lead.city || 'Local Area'})`,
      category: 'seo_reputation',
      reason: `Boost ${lead.business_name}'s ranking into the top 3 Google Maps spots when customers search for "${tradeWord} near me".`,
      monthlyValueEstimate: isIndia ? '₹15,000 - ₹30,000/mo' : '$1,200 - $1,800/mo',
    },
    {
      id: 'meta_paid_ads',
      name: `High-ROI Facebook & Instagram Ads Lead Engine`,
      category: 'lead_gen',
      reason: `Run geo-targeted Reels & video ads targeting local customers looking for ${tradeWord.toLowerCase()} services.`,
      monthlyValueEstimate: isIndia ? '₹20,000 - ₹45,000/mo' : '$1,500 - $3,500/mo',
    },
    {
      id: 'tap_to_call_funnel',
      name: isIndia
        ? `WhatsApp Instant Lead & 1-Tap Mobile Call Funnel`
        : `24/7 Mobile Tap-to-Call & Instant Dispatch Funnel`,
      category: 'web_conversion',
      reason: `Over 75% of local traffic comes from mobile. Deploy instant WhatsApp/call buttons and lead forms to stop losing inquiries.`,
      monthlyValueEstimate: isIndia ? '₹15,000 - ₹35,000 setup' : '$1,200 - $2,500 setup',
    },
    {
      id: 'ai_webchat_receptionist',
      name: `AI Webchat & Automated Appointment Booking`,
      category: 'automation',
      reason: `Capture qualified leads 24/7 after hours, answer common FAQs, and auto-book consultations into your calendar.`,
      monthlyValueEstimate: isIndia ? '₹10,000 - ₹20,000/mo' : '$600 - $1,000/mo',
    },
    {
      id: 'review_acceleration',
      name: `Automated 5-Star Google Review Acceleration System`,
      category: 'seo_reputation',
      reason: `Automated WhatsApp/SMS & email review follow-up sequence after every job to build trust and outrank local competitors.`,
      monthlyValueEstimate: isIndia ? '₹8,000 - ₹15,000/mo' : '$500 - $900/mo',
    },
    {
      id: 'speed_redesign',
      name: `Ultra-Fast High-Converting Website Redesign`,
      category: 'web_conversion',
      reason: `Modernize website with fast page load speeds, trust badges, clear pricing/offers, and conversion-optimized landing pages.`,
      monthlyValueEstimate: isIndia ? '₹25,000 - ₹60,000 one-time' : '$2,500 - $5,000 one-time',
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
 * Parses real crawled social links and Google Maps rating stored in lead notes.
 */
export interface RealLeadMetadata {
  email?: string | null;
  priority?: LeadPriority | null;
  ownerName?: string | null;
  remark?: string | null;
  googleRating?: number | null;
  googleReviewsCount?: number | null;
  googlePlaceUrl?: string | null;
  contactPageUrl?: string | null;
  instagramFollowers?: number | null;
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    twitter?: string;
    youtube?: string;
  };
}

/**
 * Merges real metadata (email, priority, ownerName, remark, contactPageUrl, socialLinks, rating) into lead notes
 * so it persists reliably in Supabase even if optional columns are not yet migrated.
 */
export function mergeRealDataIntoNotes(
  existingNotes: string | null | undefined,
  patch: RealLeadMetadata
): string {
  const raw = existingNotes || '';
  const match = raw.match(/\[REAL_DATA\]([\s\S]*?)\[\/REAL_DATA\]/);
  const cleanNotes = raw.replace(/\[REAL_DATA\][\s\S]*?\[\/REAL_DATA\]\s*/g, '').trim();

  let current: RealLeadMetadata = {};
  if (match) {
    try {
      current = JSON.parse(match[1]) as RealLeadMetadata;
    } catch {
      current = {};
    }
  }

  const merged: RealLeadMetadata = {
    ...current,
    ...(patch.email !== undefined ? { email: patch.email } : {}),
    ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
    ...(patch.ownerName !== undefined ? { ownerName: patch.ownerName } : {}),
    ...(patch.remark !== undefined ? { remark: patch.remark } : {}),
    ...(patch.googleRating !== undefined ? { googleRating: patch.googleRating } : {}),
    ...(patch.googleReviewsCount !== undefined ? { googleReviewsCount: patch.googleReviewsCount } : {}),
    ...(patch.googlePlaceUrl !== undefined ? { googlePlaceUrl: patch.googlePlaceUrl } : {}),
    ...(patch.contactPageUrl !== undefined ? { contactPageUrl: patch.contactPageUrl } : {}),
    ...(patch.instagramFollowers !== undefined ? { instagramFollowers: patch.instagramFollowers } : {}),
    socialLinks: {
      ...(current.socialLinks || {}),
      ...(patch.socialLinks || {}),
    },
  };

  const tag = `[REAL_DATA]${JSON.stringify(merged)}[/REAL_DATA]`;
  return cleanNotes ? `${cleanNotes}\n${tag}` : tag;
}

function generateDefaultRemark(lead: Lead, socialPresence: SocialPresence | null, email: string | null): string {
  const issues: string[] = [];

  if (!lead.website) {
    issues.push('No website (needs high-converting landing page)');
  } else if (lead.website_status === 'down') {
    issues.push('Website unreachable/slow (needs redesign & speed fix)');
  } else if (lead.website.startsWith('http://')) {
    issues.push('No SSL/HTTPS (needs security & trust fix)');
  }

  if (!email) {
    issues.push('No direct email visible (needs 24/7 lead capture & booking)');
  }

  const missingSocials: string[] = [];
  if (!socialPresence?.instagram) missingSocials.push('IG');
  if (!socialPresence?.facebook) missingSocials.push('FB');
  if (missingSocials.length > 0) {
    issues.push(`Missing ${missingSocials.join('/')} presence`);
  } else if (socialPresence?.instagram && (socialPresence.instagram.followers ?? 0) < 300) {
    issues.push('Low Instagram followers (needs Meta Ads & Reels)');
  }

  if (socialPresence?.google && socialPresence.google.reviewsCount > 0 && socialPresence.google.reviewsCount < 50) {
    issues.push('Low Google reviews (needs review automation)');
  }

  if (issues.length === 0) {
    issues.push('Needs online booking, mobile tap-to-call & Local SEO boost');
  }

  return issues.slice(0, 3).join(' • ');
}

function parseRealSocialData(notes?: string | null): {
  cleanNotes: string | null;
  socialPresence: SocialPresence | null;
  contactPageUrl: string | null;
  extractedEmail: string | null;
  extractedPriority: LeadPriority | null;
  extractedOwnerName: string | null;
  extractedRemark: string | null;
} {
  if (!notes) {
    return {
      cleanNotes: null,
      socialPresence: null,
      contactPageUrl: null,
      extractedEmail: null,
      extractedPriority: null,
      extractedOwnerName: null,
      extractedRemark: null,
    };
  }
  const match = notes.match(/\[REAL_DATA\]([\s\S]*?)\[\/REAL_DATA\]/);
  if (!match) {
    return {
      cleanNotes: notes,
      socialPresence: null,
      contactPageUrl: null,
      extractedEmail: null,
      extractedPriority: null,
      extractedOwnerName: null,
      extractedRemark: null,
    };
  }

  const cleanNotes = notes.replace(/\[REAL_DATA\][\s\S]*?\[\/REAL_DATA\]\s*/g, '').trim() || null;

  try {
    const parsed = JSON.parse(match[1]) as RealLeadMetadata;

    const socialPresence: SocialPresence = {};
    if (parsed.socialLinks?.facebook) {
      socialPresence.facebook = {
        url: parsed.socialLinks.facebook,
        followers: 0,
        handle: 'Facebook',
      };
    }
    if (parsed.socialLinks?.instagram) {
      socialPresence.instagram = {
        url: parsed.socialLinks.instagram,
        followers: parsed.instagramFollowers ?? 0,
        handle: 'Instagram',
      };
    }
    if (parsed.socialLinks?.linkedin) {
      socialPresence.linkedin = {
        url: parsed.socialLinks.linkedin,
        followers: 0,
        handle: 'LinkedIn',
      };
    }
    if (parsed.googleRating != null || parsed.googlePlaceUrl) {
      socialPresence.google = {
        rating: parsed.googleRating ?? 0,
        reviewsCount: parsed.googleReviewsCount ?? 0,
        placeUrl: parsed.googlePlaceUrl || '',
      };
    }

    return {
      cleanNotes,
      socialPresence,
      contactPageUrl: parsed.contactPageUrl || null,
      extractedEmail: parsed.email || null,
      extractedPriority: parsed.priority || null,
      extractedOwnerName: parsed.ownerName || null,
      extractedRemark: parsed.remark || null,
    };
  } catch {
    return {
      cleanNotes,
      socialPresence: null,
      contactPageUrl: null,
      extractedEmail: null,
      extractedPriority: null,
      extractedOwnerName: null,
      extractedRemark: null,
    };
  }
}

/**
 * Enriches a lead with email, social presence, and recommended agency services.
 */
export function enrichLead(lead: Lead): Lead {
  const normalizedDomain = lead.normalized_domain || (lead.website ? normalizeDomain(lead.website) : null);
  const {
    cleanNotes,
    socialPresence: parsedRealSocial,
    contactPageUrl,
    extractedEmail,
    extractedPriority,
    extractedOwnerName,
    extractedRemark,
  } = parseRealSocialData(lead.notes);
  const isRealScrapedLead = lead.source === 'local_system' || lead.source === 'google_places';

  // Only preserve real email for scraped leads; never invent fake email addresses for real businesses
  let email = lead.email || extractedEmail;
  if (!email && normalizedDomain && !isRealScrapedLead) {
    const prefixes = ['contact', 'dispatch', 'info', 'service', 'office'];
    const prefixIndex = getHash(lead.business_name) % prefixes.length;
    email = `${prefixes[prefixIndex]}@${normalizedDomain}`;
  }

  // Use real parsed social presence if available; only fall back to generated for legacy/manual leads
  const socialPresence =
    lead.social_presence ||
    parsedRealSocial ||
    (isRealScrapedLead
      ? {
          google: {
            rating: 0,
            reviewsCount: 0,
            placeUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${lead.business_name} ${lead.city || ''} ${lead.state || ''}`
            )}`,
          },
        }
      : generateSocialPresence({
          business_name: lead.business_name,
          normalized_domain: normalizedDomain,
          website: lead.website,
          city: lead.city,
          state: lead.state,
        }));

  // Generate Recommended Services
  const { names, details } = generateRecommendedServices({
    business_name: lead.business_name,
    category: lead.category,
    city: lead.city,
    country: lead.country,
    lead_score: lead.lead_score,
    social_presence: socialPresence,
  });

  const resolvedEmail = email || null;
  const resolvedRemark =
    lead.remark ?? extractedRemark ?? generateDefaultRemark(lead, socialPresence, resolvedEmail);

  return {
    ...lead,
    notes: cleanNotes,
    normalized_domain: normalizedDomain,
    email: resolvedEmail,
    priority: lead.priority ?? extractedPriority ?? null,
    owner_name: lead.owner_name ?? extractedOwnerName ?? null,
    remark: resolvedRemark,
    contact_page_url: lead.contact_page_url || contactPageUrl || null,
    social_presence: socialPresence,
    recommended_services: lead.recommended_services && lead.recommended_services.length > 0 ? lead.recommended_services : names,
    recommended_service_details: lead.recommended_service_details && lead.recommended_service_details.length > 0 ? lead.recommended_service_details : details,
  };
}
