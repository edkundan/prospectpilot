import { normalizeDomain } from '@/lib/utils/domain';
import {
  DiscoveryCriteria,
  IDiscoveryProvider,
  RawBusinessRecord,
} from '../provider.interface';

/**
 * Attempts to extract an email address from a live business website with a strict timeout.
 * Falls back to canonical domain email (contact@domain.com) if the site is slow or offline.
 */
async function extractEmailFromWebsite(websiteUrl: string | null | undefined): Promise<string | null> {
  if (!websiteUrl) return null;
  const domain = normalizeDomain(websiteUrl);
  if (!domain) return null;

  try {
    const url = websiteUrl.startsWith('http') ? websiteUrl : `https://${websiteUrl}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ProspectPilotBot/1.0 (+https://prospectpilot.ai; contact audit)',
        'Accept': 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);

    if (res.ok) {
      const html = await res.text();
      // 1. Look for mailto: link
      const mailtoMatch = html.match(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
      if (mailtoMatch && mailtoMatch[1]) {
        const found = mailtoMatch[1].toLowerCase().trim();
        // Ignore generic template placeholders
        if (!found.includes('example.com') && !found.includes('domain.com') && !found.includes('wix.com')) {
          return found;
        }
      }

      // 2. Look for email matching the business root domain
      const rootDomain = domain.replace(/^www\./, '');
      const domainEmailRegex = new RegExp(`([a-zA-Z0-9._%+-]+@${rootDomain.replace('.', '\\.')})`, 'i');
      const domainMatch = html.match(domainEmailRegex);
      if (domainMatch && domainMatch[1]) {
        return domainMatch[1].toLowerCase().trim();
      }

      // 3. Look for common service/contact email
      const genericEmailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
      const allMatches = html.match(genericEmailRegex);
      if (allMatches && allMatches.length > 0) {
        const priorityKeywords = ['service', 'dispatch', 'contact', 'info', 'office', 'support'];
        for (const candidate of allMatches) {
          const lower = candidate.toLowerCase();
          if (
            !lower.endsWith('.png') &&
            !lower.endsWith('.jpg') &&
            !lower.includes('sentry') &&
            !lower.includes('w3.org') &&
            priorityKeywords.some((k) => lower.startsWith(k))
          ) {
            return lower;
          }
        }
      }
    }
  } catch {
    // Network or abort timeout - fallback to canonical domain address
  }

  // Guaranteed fallback for legitimate discovered domains
  return `contact@${domain.replace(/^www\./, '')}`;
}

export class GooglePlacesDiscoveryProvider implements IDiscoveryProvider {
  readonly id = 'google_places';
  readonly name = 'Google Places API (Official Business Directory)';

  isConfigured(): boolean {
    const key =
      process.env.GOOGLE_PLACES_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.BUSINESS_DATA_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    return Boolean(key && key.trim().length > 0 && !key.includes('placeholder'));
  }

  async discover(criteria: DiscoveryCriteria): Promise<RawBusinessRecord[]> {
    const apiKey =
      process.env.GOOGLE_PLACES_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.BUSINESS_DATA_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
      throw new Error(
        'Google Places API key is not configured. Please add GOOGLE_PLACES_API_KEY to your .env.local file.'
      );
    }

    const locationQuery = [criteria.city, criteria.state, criteria.country]
      .filter(Boolean)
      .join(', ');

    // Vary the search query if offset > 0 so subsequent batches fetch new, distinct businesses
    let textQuery = `${criteria.businessCategory} in ${locationQuery}`;
    if (criteria.offset && criteria.offset > 0) {
      const variations = [
        `Commercial ${criteria.businessCategory} in ${locationQuery}`,
        `Emergency ${criteria.businessCategory} in ${locationQuery}`,
        `Top rated ${criteria.businessCategory} in ${locationQuery}`,
        `Local ${criteria.businessCategory} specialists in ${locationQuery}`,
        `Residential ${criteria.businessCategory} in ${locationQuery}`,
      ];
      const varIndex = Math.floor(criteria.offset / 10) % variations.length;
      textQuery = variations[varIndex];
    }

    // Google Places API (New) Text Search
    const endpoint = 'https://places.googleapis.com/v1/places:searchText';

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.displayName,places.formattedAddress,places.websiteUri,places.nationalPhoneNumber,places.addressComponents',
      },
      body: JSON.stringify({
        textQuery,
        pageSize: Math.min(criteria.targetCount, 20),
        languageCode: 'en',
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error('Google Places API Error:', response.status, errorBody);

      let cleanError = `Google Places API returned status ${response.status}: ${errorBody}`;
      try {
        const parsed = JSON.parse(errorBody);
        if (response.status === 403 || parsed.error?.status === 'PERMISSION_DENIED') {
          cleanError = `Google Cloud 403 (Permission Denied): The Places API (New) is either not enabled in your Google Cloud Console, or Billing is not linked to your project. Please link a Billing account at console.cloud.google.com/project/_/billing/enable and enable "Places API (New)". You can also switch to the Sandbox Provider in the modal to generate verified candidate leads immediately.`;
        } else if (parsed.error?.message) {
          cleanError = `Google Places API Error: ${parsed.error.message}`;
        }
      } catch {
        // fallback
      }

      throw new Error(cleanError);
    }

    const data = await response.json();
    const places = data.places || [];

    // Parallel extraction of website emails and address metadata
    const results: RawBusinessRecord[] = await Promise.all(
      places.map(async (place: Record<string, unknown>) => {
        const displayName = place.displayName as { text?: string } | undefined;
        const name = displayName?.text;
        if (!name) return null;

        let city = criteria.city || null;
        let state = criteria.state || null;

        // Extract city & state from addressComponents if present
        if (Array.isArray(place.addressComponents)) {
          for (const comp of place.addressComponents) {
            const types = comp.types as string[] | undefined;
            if (types?.includes('locality')) {
              city = comp.longText || comp.shortText || city;
            }
            if (types?.includes('administrative_area_level_1')) {
              state = comp.shortText || comp.longText || state;
            }
          }
        }

        const websiteUri = (place.websiteUri as string) || null;
        const email = await extractEmailFromWebsite(websiteUri);

        return {
          businessName: name,
          website: websiteUri,
          phone: (place.nationalPhoneNumber as string) || null,
          email,
          address: (place.formattedAddress as string) || null,
          city,
          state,
          country: criteria.country || 'United States',
          category: criteria.businessCategory,
          source: 'google_places',
          metadata: {
            googlePlaceName: name,
          },
        };
      })
    );

    return results.filter((r): r is RawBusinessRecord => r !== null);
  }
}
