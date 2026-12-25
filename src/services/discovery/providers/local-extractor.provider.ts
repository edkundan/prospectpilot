import fs from 'fs';
import puppeteer from 'puppeteer-core';
import { EmailCrawlerService } from '@/services/crawler/email-crawler.service';
import {
  DiscoveryCriteria,
  IDiscoveryProvider,
  RawBusinessRecord,
} from '../provider.interface';

const CHROME_CANDIDATES = [
  process.env.CHROME_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].filter((p): p is string => Boolean(p));

function findChromeExecutable(): string | null {
  for (const candidate of CHROME_CANDIDATES) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function cleanWebsiteUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    // Strip tracking params like utm_source, utm_medium, gclid, fbclid
    const paramsToDelete: string[] = [];
    parsed.searchParams.forEach((_, key) => {
      if (
        key.startsWith('utm_') ||
        key === 'gclid' ||
        key === 'fbclid' ||
        key === 'mc_cid' ||
        key === 'mc_eid'
      ) {
        paramsToDelete.push(key);
      }
    });
    paramsToDelete.forEach((k) => parsed.searchParams.delete(k));
    const cleaned = parsed.toString();
    return cleaned.endsWith('/?') ? cleaned.slice(0, -1) : cleaned;
  } catch {
    return rawUrl;
  }
}

function parseFollowerCount(metaText: string | null | undefined): number | null {
  if (!metaText) return null;
  const match = metaText.match(/([\d.,]+)\s*([KkMm])?\s+Followers/i);
  if (!match) return null;
  const num = parseFloat(match[1].replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;
  const suffix = (match[2] || '').toUpperCase();
  if (suffix === 'K') return Math.round(num * 1000);
  if (suffix === 'M') return Math.round(num * 1000000);
  return Math.round(num);
}

function parseAddressParts(
  address: string | null,
  fallbackCity?: string | null,
  fallbackState?: string | null,
  fallbackCountry?: string
): { city: string | null; state: string | null; country: string } {
  let city = fallbackCity || null;
  let state = fallbackState || null;
  let country = fallbackCountry || 'United States';

  if (address) {
    // Handles both US ("2620 Buell Ave, Austin, TX 78757, United States")
    // and India ("Shop 12, Sector 18, Noida, Uttar Pradesh 201301, India")
    const parts = address.split(',').map((p) => p.trim());
    if (parts.length >= 2) {
      const lastPart = parts[parts.length - 1];
      if (lastPart && /^[A-Za-z\s]+$/.test(lastPart)) {
        country = lastPart;
      }
    }
    if (parts.length >= 3) {
      const cityPart = parts[parts.length - 3];
      const stateZipPart = parts[parts.length - 2];
      if (cityPart && !/^\d/.test(cityPart)) {
        city = cityPart;
      }
      const usStateMatch = stateZipPart?.match(/^([A-Z]{2})\b/);
      if (usStateMatch && usStateMatch[1]) {
        state = usStateMatch[1];
      } else if (stateZipPart) {
        // Indian / International format: "Uttar Pradesh 201301" -> "Uttar Pradesh"
        const cleanedState = stateZipPart.replace(/\s*\d{4,6}\s*$/, '').trim();
        if (cleanedState && !/^\d+$/.test(cleanedState)) {
          state = cleanedState;
        }
      }
    }
  }

  return { city, state, country };
}

export class LocalSystemDiscoveryProvider implements IDiscoveryProvider {
  readonly id = 'local_system';
  readonly name = 'Local System Real Scraper (Live Google Maps + Website Crawler)';

  isConfigured(): boolean {
    return findChromeExecutable() !== null;
  }

  async discover(criteria: DiscoveryCriteria): Promise<RawBusinessRecord[]> {
    const executablePath = findChromeExecutable();
    if (!executablePath) {
      throw new Error(
        'Google Chrome executable not found on this machine. Please install Google Chrome or set CHROME_EXECUTABLE_PATH.'
      );
    }

    const locationParts = [criteria.city, criteria.state, criteria.country].filter(Boolean);
    const locationQuery = locationParts.join(', ');

    const queryVariations = [
      `${criteria.businessCategory} in ${locationQuery}`,
      `Best ${criteria.businessCategory} in ${locationQuery}`,
      `Top ${criteria.businessCategory} near ${locationQuery}`,
      `${criteria.businessCategory} services in ${locationQuery}`,
      `Commercial ${criteria.businessCategory} in ${locationQuery}`,
    ];

    const startVariationIdx = criteria.offset ? Math.floor(criteria.offset / 20) % queryVariations.length : 0;
    const desiredCount = Math.min(Math.max(criteria.targetCount || 10, 1), 150);
    const skipCount = criteria.offset ? criteria.offset % 20 : 0;
    const totalToCollect = desiredCount + skipCount;

    const browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-software-rasterizer',
        '--no-zygote',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-default-apps',
        '--disable-sync',
        '--mute-audio',
        '--js-flags=--max-old-space-size=256',
        '--lang=en-US',
      ],
    });

    const scrapedPlaces: Array<{
      businessName: string;
      website: string | null;
      phone: string | null;
      address: string | null;
      rating: number | null;
      reviewsCount: number | null;
      placeUrl: string;
    }> = [];

    const setupLightweightPage = async () => {
      const p = await browser.newPage();
      await p.setUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      );
      await p.setViewport({ width: 1280, height: 900 });
      await p.setRequestInterception(true);
      p.on('request', (req) => {
        const type = req.resourceType();
        if (type === 'image' || type === 'media' || type === 'font' || type === 'stylesheet') {
          req.abort();
        } else {
          req.continue();
        }
      });
      return p;
    };

    try {
      const searchPage = await setupLightweightPage();
      const collectedMap = new Map<string, { name: string; url: string }>();

      // Loop over query variations until we collect enough unique places (handles 50 / 100+ batches!)
      for (let v = 0; v < queryVariations.length && collectedMap.size < totalToCollect; v++) {
        const q = queryVariations[(startVariationIdx + v) % queryVariations.length];
        if (criteria.onProgress) {
          await criteria.onProgress(
            `Searching Google Maps (${collectedMap.size}/${desiredCount} found so far)...`
          );
        }

        try {
          const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(q)}?hl=en`;
          await searchPage.goto(mapsUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
          await searchPage.waitForSelector('div[role="feed"]', { timeout: 12000 }).catch(() => null);

          let previousSize = collectedMap.size;
          let stagnantRounds = 0;
          const maxScrolls = desiredCount > 25 ? 18 : 10;

          for (let scrollRound = 0; scrollRound < maxScrolls; scrollRound++) {
            const batchLinks = await searchPage.evaluate(() => {
              const links = Array.from(
                document.querySelectorAll('div[role="feed"] a[href*="/maps/place/"]')
              );
              const results: Array<{ name: string; url: string }> = [];
              for (const el of links) {
                const href = el.getAttribute('href') || '';
                const name = el.getAttribute('aria-label') || el.textContent?.trim() || '';
                if (href && name) {
                  results.push({ name, url: href });
                }
              }
              return results;
            });

            for (const link of batchLinks) {
              const key = link.name.toLowerCase().trim();
              if (!collectedMap.has(key)) {
                collectedMap.set(key, link);
              }
            }

            if (collectedMap.size >= totalToCollect) break;

            if (collectedMap.size === previousSize) {
              stagnantRounds++;
              if (stagnantRounds >= 3) break;
            } else {
              stagnantRounds = 0;
            }
            previousSize = collectedMap.size;

            await searchPage.evaluate(() => {
              const feed = document.querySelector('div[role="feed"]');
              if (feed) {
                feed.scrollTop = feed.scrollHeight;
              }
            });
            await new Promise((r) => setTimeout(r, 1000));
          }
        } catch {
          // Continue to next query variation if one times out
        }
      }

      await searchPage.close().catch(() => {});

      const allLinks = Array.from(collectedMap.values());
      const targetSlice = allLinks.slice(skipCount, skipCount + desiredCount);

      if (criteria.onProgress) {
        await criteria.onProgress(
          `Extracting details for ${targetSlice.length} businesses from Google Maps...`
        );
      }

      // Parallel 3-tab pool for fast place detail extraction
      const poolSize = 3;
      const pages = await Promise.all(
        Array.from({ length: Math.min(poolSize, Math.max(targetSlice.length, 1)) }, () =>
          setupLightweightPage()
        )
      );

      for (let i = 0; i < targetSlice.length; i += pages.length) {
        const chunk = targetSlice.slice(i, i + pages.length);
        const extracted = await Promise.all(
          chunk.map(async (item, idx) => {
            const p = pages[idx];
            try {
              await p.goto(item.url, { waitUntil: 'domcontentloaded', timeout: 12000 });
              await p.waitForSelector('h1', { timeout: 5000 }).catch(() => null);
              await new Promise((r) => setTimeout(r, 450));

              const details = await p.evaluate(() => {
                const h1 = document.querySelector('h1')?.textContent?.trim() || '';
                const websiteEl = document.querySelector(
                  'a[data-item-id="authority"]'
                ) as HTMLAnchorElement | null;
                const website = websiteEl?.href || null;

                const phoneEl = document.querySelector('button[data-item-id^="phone:tel:"]');
                const phone =
                  phoneEl?.getAttribute('aria-label')?.replace(/^Phone:\s*/i, '').trim() ||
                  phoneEl?.textContent?.trim() ||
                  null;

                const addressEl = document.querySelector('button[data-item-id="address"]');
                const address =
                  addressEl?.getAttribute('aria-label')?.replace(/^Address:\s*/i, '').trim() ||
                  addressEl?.textContent?.trim() ||
                  null;

                const ratingEl = document.querySelector('div.F7nice span[aria-hidden="true"]');
                const ratingStr = ratingEl?.textContent?.trim() || '';
                const rating = ratingStr ? parseFloat(ratingStr) : null;

                const reviewsEl = document.querySelector('div.F7nice span[aria-label*="review"]');
                const reviewsLabel = reviewsEl?.getAttribute('aria-label') || '';
                const reviewsMatch = reviewsLabel.match(/([\d,]+)/);
                const reviewsCount = reviewsMatch
                  ? parseInt(reviewsMatch[1].replace(/,/g, ''), 10)
                  : null;

                return { h1, website, phone, address, rating, reviewsCount };
              });

              const businessName = details.h1 || item.name;
              if (!businessName) return null;

              return {
                businessName,
                website: cleanWebsiteUrl(details.website),
                phone: details.phone,
                address: details.address,
                rating: Number.isFinite(details.rating) ? details.rating : null,
                reviewsCount: Number.isFinite(details.reviewsCount) ? details.reviewsCount : null,
                placeUrl: item.url.split('?')[0],
              };
            } catch {
              return null;
            }
          })
        );

        for (const row of extracted) {
          if (row) scrapedPlaces.push(row);
        }

        if (criteria.onProgress && scrapedPlaces.length > 0 && i % 9 === 0) {
          await criteria.onProgress(
            `Extracted ${scrapedPlaces.length}/${targetSlice.length} Google Maps profiles...`
          );
        }
      }

      // Close extra tabs, keep 1 page for optional quick Chrome fallback if batch is small
      for (let idx = 1; idx < pages.length; idx++) {
        await pages[idx].close().catch(() => {});
      }
      const page = pages[0];

      // Crawl websites in fast parallel chunks of 8 and stream each batch to DB immediately!
      const records: RawBusinessRecord[] = [];
      const chunkSize = 8;
      const enableDeepChromeFallback = desiredCount <= 25;

      for (let i = 0; i < scrapedPlaces.length; i += chunkSize) {
        const chunk = scrapedPlaces.slice(i, i + chunkSize);
        if (criteria.onProgress) {
          await criteria.onProgress(
            `Crawling websites for emails, owners & socials (${Math.min(i + chunk.length, scrapedPlaces.length)}/${scrapedPlaces.length})...`
          );
        }

        const crawledChunk = await Promise.all(
          chunk.map(async (place) => {
            let email: string | null = null;
            let contactPageUrl: string | null = null;
            let ownerName: string | null = null;
            let socialLinks: {
              facebook?: string;
              instagram?: string;
              linkedin?: string;
              twitter?: string;
              youtube?: string;
            } = {};
            let websiteReachable = false;

            if (place.website) {
              try {
                const crawl = await EmailCrawlerService.crawlWebsite(
                  place.website,
                  place.businessName,
                  { disableFallback: true }
                );
                websiteReachable = crawl.success;
                email = crawl.primaryEmail;
                contactPageUrl = crawl.contactPageUrl || null;
                ownerName = crawl.ownerName || null;
                socialLinks = crawl.socialLinks || {};
              } catch {
                websiteReachable = false;
              }
            }

            return {
              place,
              email,
              contactPageUrl,
              ownerName,
              socialLinks,
              websiteReachable,
            };
          })
        );

        const batchRecords: RawBusinessRecord[] = [];

        for (const item of crawledChunk) {
          if (
            enableDeepChromeFallback &&
            item.place.website &&
            (!item.email || !item.websiteReachable || Object.keys(item.socialLinks).length === 0)
          ) {
            try {
              await page.goto(item.place.website, { waitUntil: 'domcontentloaded', timeout: 7000 });
              await new Promise((r) => setTimeout(r, 800));
              const renderedHtml = await page.content();
              if (renderedHtml && renderedHtml.length > 200) {
                item.websiteReachable = true;
                const { mailtoEmails, textEmails } = EmailCrawlerService.extractEmailsFromHtml(renderedHtml);
                const allEmails = [...mailtoEmails, ...textEmails];
                if (!item.email && allEmails.length > 0) {
                  let host = '';
                  try {
                    host = new URL(item.place.website).hostname.replace(/^www\./, '');
                  } catch {
                    // ignore
                  }
                  item.email = EmailCrawlerService.pickBestEmail(allEmails, host, mailtoEmails).primary;
                }
                const renderedSocials = EmailCrawlerService.extractSocialLinks(renderedHtml, item.place.website);
                item.socialLinks = { ...renderedSocials, ...item.socialLinks };
                if (!item.contactPageUrl) {
                  item.contactPageUrl = EmailCrawlerService.findContactPageUrl(renderedHtml, item.place.website);
                }
                if (!item.ownerName) {
                  item.ownerName = EmailCrawlerService.extractOwnerNameFromHtml(renderedHtml);
                }
              }
            } catch {
              // ignore site timeout in Chrome fallback
            }
          }

          let instagramFollowers: number | null = null;
          if (enableDeepChromeFallback && item.socialLinks.instagram) {
            try {
              await page.goto(item.socialLinks.instagram, { waitUntil: 'domcontentloaded', timeout: 6000 });
              const metaContent = await page.evaluate(
                () =>
                  document.querySelector('meta[name="description"]')?.getAttribute('content') ||
                  document.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
                  ''
              );
              instagramFollowers = parseFollowerCount(metaContent);
            } catch {
              instagramFollowers = null;
            }
          }

          const { city, state, country } = parseAddressParts(
            item.place.address,
            criteria.city,
            criteria.state,
            criteria.country
          );

          const rec: RawBusinessRecord = {
            businessName: item.place.businessName,
            website: item.place.website,
            phone: item.place.phone,
            email: item.email,
            address: item.place.address,
            city,
            state,
            country,
            category: criteria.businessCategory,
            source: this.id,
            metadata: {
              websiteReachable: item.websiteReachable,
              contactPageUrl: item.contactPageUrl,
              ownerName: item.ownerName,
              googleRating: item.place.rating,
              googleReviewsCount: item.place.reviewsCount,
              googlePlaceUrl: item.place.placeUrl,
              socialLinks: item.socialLinks,
              instagramFollowers,
            },
          };

          records.push(rec);
          batchRecords.push(rec);
        }

        // Stream each crawled batch to DiscoveryService immediately!
        if (criteria.onProgress && batchRecords.length > 0) {
          await criteria.onProgress(
            `Saved ${records.length}/${scrapedPlaces.length} leads...`,
            batchRecords
          );
        }
      }

      return records;
    } finally {
      await browser.close();
    }
  }
}
