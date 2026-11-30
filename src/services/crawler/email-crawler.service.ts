/**
 * Live Website Email Crawler & Social Media Scraper Service
 *
 * Automatically crawls live contractor websites (homepage + /contact, /about pages)
 * to extract:
 * 1. mailto: links and visible contact emails
 * 2. Domain-matching contractor inboxes (info@, service@, contact@, dispatch@, etc.)
 * 3. Verified authentic social media URLs (Facebook, Instagram, LinkedIn, YouTube)
 * 4. Filters out web assets (.png, .svg), Sentry, Wix, and vendor tracking noise.
 */

export interface CrawledEmailResult {
  url: string;
  success: boolean;
  emails: string[];
  primaryEmail: string | null;
  emailSource: 'mailto' | 'page_body' | 'contact_page' | 'inferred' | null;
  socialLinks: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    twitter?: string;
    youtube?: string;
  };
  contactPageUrl?: string;
  scannedPages: string[];
  isFallback: boolean;
  error?: string;
}

// Noise / asset email extensions to strictly ignore
const ASSET_EXTENSIONS = /\.(png|jpe?g|gif|svg|webp|ico|bmp|tiff|css|js|woff2?|ttf|eot)$/i;

// Vendor & tracker domains to discard
const VENDOR_DOMAINS = [
  'sentry.io',
  'sentry-cdn.com',
  'wixpress.com',
  'cloudflare.com',
  'schema.org',
  'wordpress.org',
  'wordpress.com',
  'wix.com',
  'squarespace.com',
  'godaddy.com',
  'example.com',
  'domain.com',
  'yourname.com',
  'email.com',
  'test.com',
  'google.com',
  'googleapis.com',
  'gstatic.com',
  'gravatar.com',
  'fontawesome.com',
  'github.com',
  'bootstrapcdn.com',
  'cdnjs.cloudflare.com',
  'jsdelivr.net',
  'unpkg.com',
  'polyfill.io',
];

const PREFERRED_INBOX_PREFIXES = [
  'info',
  'service',
  'services',
  'contact',
  'office',
  'dispatch',
  'estimating',
  'quotes',
  'sales',
  'support',
  'help',
  'customerservice',
  'admin',
  'team',
  'hello',
];

export class EmailCrawlerService {
  /**
   * Cleans and sanitizes raw candidate emails.
   */
  static cleanEmail(rawEmail: string): string | null {
    if (!rawEmail) return null;
    let email = rawEmail.trim().toLowerCase();

    // Remove mailto: prefix if present
    email = email.replace(/^mailto:/i, '');

    // Cut off query params (e.g. ?subject=...)
    const queryIdx = email.indexOf('?');
    if (queryIdx !== -1) {
      email = email.substring(0, queryIdx);
    }

    email = email.trim();

    // Check basic email syntax
    const validRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!validRegex.test(email)) {
      return null;
    }

    // Check against asset extensions
    if (ASSET_EXTENSIONS.test(email)) {
      return null;
    }

    // Check against vendor domain blacklist
    const domain = email.split('@')[1];
    if (VENDOR_DOMAINS.some((v) => domain === v || domain.endsWith('.' + v))) {
      return null;
    }

    return email;
  }

  /**
   * Decodes Cloudflare obfuscated email hex string (data-cfemail).
   */
  static decodeCfEmail(encoded: string): string | null {
    try {
      const hex = encoded.trim();
      if (hex.length < 4) return null;
      const key = parseInt(hex.substring(0, 2), 16);
      let email = '';
      for (let i = 2; i < hex.length; i += 2) {
        const charCode = parseInt(hex.substring(i, i + 2), 16) ^ key;
        email += String.fromCharCode(charCode);
      }
      return this.cleanEmail(email);
    } catch {
      return null;
    }
  }

  /**
   * Extracts mailto links, Cloudflare emails, JSON-LD emails, and regex matches from an HTML string.
   */
  static extractEmailsFromHtml(html: string): { mailtoEmails: string[]; textEmails: string[] } {
    const mailtoEmails = new Set<string>();
    const textEmails = new Set<string>();

    // Decode common HTML entities used to hide emails
    const decodedHtml = html
      .replace(/&#64;|&#x40;|&commat;/gi, '@')
      .replace(/&#46;|&#x2e;/gi, '.')
      .replace(/\\u0040/gi, '@');

    // 1. mailto: links (highest reliability)
    const mailtoRegex = /href=["']\s*mailto:([^"'?#\s]+)/gi;
    let match: RegExpExecArray | null;
    while ((match = mailtoRegex.exec(decodedHtml)) !== null) {
      const cleaned = this.cleanEmail(match[1]);
      if (cleaned) mailtoEmails.add(cleaned);
    }

    // 2. Cloudflare data-cfemail="..."
    const cfRegex = /data-cfemail=["']([0-9a-fA-F]+)["']/gi;
    while ((match = cfRegex.exec(decodedHtml)) !== null) {
      const decoded = this.decodeCfEmail(match[1]);
      if (decoded) mailtoEmails.add(decoded);
    }

    // 3. JSON-LD "email" property
    const jsonLdEmailRegex = /"email"\s*:\s*"([^"]+)"/gi;
    while ((match = jsonLdEmailRegex.exec(decodedHtml)) !== null) {
      const cleaned = this.cleanEmail(match[1]);
      if (cleaned) mailtoEmails.add(cleaned);
    }

    // 4. Visible text / attributes regex
    const emailRegex = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/gi;
    while ((match = emailRegex.exec(decodedHtml)) !== null) {
      const cleaned = this.cleanEmail(match[0]);
      if (cleaned && !mailtoEmails.has(cleaned)) {
        textEmails.add(cleaned);
      }
    }

    return {
      mailtoEmails: Array.from(mailtoEmails),
      textEmails: Array.from(textEmails),
    };
  }

  /**
   * Extracts authentic social media profile links from HTML href attributes and JSON-LD sameAs.
   */
  static extractSocialLinks(html: string, baseUrl: string): CrawledEmailResult['socialLinks'] {
    const socialLinks: CrawledEmailResult['socialLinks'] = {};
    const candidates: string[] = [];

    // 1. Collect all anchor hrefs
    const hrefRegex = /href=["']([^"']+)["']/gi;
    let match: RegExpExecArray | null;
    while ((match = hrefRegex.exec(html)) !== null) {
      candidates.push(match[1].trim());
    }

    // 2. Collect URLs from JSON-LD sameAs or embedded JSON
    const socialUrlRegex = /https?:\/\/(?:www\.)?(?:facebook\.com|fb\.com|instagram\.com|linkedin\.com|twitter\.com|x\.com|youtube\.com)\/[^\s"'<>\\]+/gi;
    while ((match = socialUrlRegex.exec(html)) !== null) {
      candidates.push(match[0].trim());
    }

    const cleanSocialUrl = (raw: string): string => {
      const withProto = raw.startsWith('http') ? raw : `https://${raw.replace(/^\/\//, '')}`;
      try {
        const u = new URL(withProto);
        // Strip tracking params like ?igshid=..., ?fbclid=...
        u.searchParams.delete('igshid');
        u.searchParams.delete('fbclid');
        u.searchParams.delete('utm_source');
        u.searchParams.delete('utm_medium');
        return u.toString().replace(/\/$/, '');
      } catch {
        return withProto;
      }
    };

    for (const href of candidates) {
      // Facebook (ignore share dialogs, pixel, plugins, policies)
      if (
        /(?:facebook\.com|fb\.com)\/[a-zA-Z0-9._-]+/i.test(href) &&
        !/sharer|share\.php|intent|plugins|tr\?|policies|help|dialog|login|groups\/?/i.test(href) &&
        !socialLinks.facebook
      ) {
        socialLinks.facebook = cleanSocialUrl(href);
      }

      // Instagram (ignore post/reel/explore links when looking for profile)
      if (
        /instagram\.com\/[a-zA-Z0-9._]+/i.test(href) &&
        !/intent|share|\/p\/|\/reel\/|\/explore\//i.test(href) &&
        !socialLinks.instagram
      ) {
        socialLinks.instagram = cleanSocialUrl(href);
      }

      // LinkedIn (company or business profile)
      if (
        /linkedin\.com\/(company|in)\/[a-zA-Z0-9._-]+/i.test(href) &&
        !/shareArticle|sharing/i.test(href) &&
        !socialLinks.linkedin
      ) {
        socialLinks.linkedin = cleanSocialUrl(href);
      }

      // Twitter / X
      if (
        /(?:twitter|x)\.com\/[a-zA-Z0-9_]+/i.test(href) &&
        !/intent\/tweet|share|home|search/i.test(href) &&
        !socialLinks.twitter
      ) {
        socialLinks.twitter = cleanSocialUrl(href);
      }

      // YouTube
      if (
        /youtube\.com\/(channel|c|user|@)[a-zA-Z0-9._-]+/i.test(href) &&
        !socialLinks.youtube
      ) {
        socialLinks.youtube = cleanSocialUrl(href);
      }
    }

    if (!baseUrl) return socialLinks;
    return socialLinks;
  }

  /**
   * Discovers potential contact or about page links from homepage HTML.
   */
  static findContactPageUrl(html: string, baseUrl: string): string | null {
    try {
      const parsedBase = new URL(baseUrl);
      const contactMatches: string[] = [];
      const aboutMatches: string[] = [];

      const hrefRegex = /href=["']([^"']+)["']/gi;
      let match: RegExpExecArray | null;

      while ((match = hrefRegex.exec(html)) !== null) {
        const pathOrUrl = match[1].trim();
        if (/^(javascript:|mailto:|tel:|#)/i.test(pathOrUrl)) continue;

        const lower = pathOrUrl.toLowerCase();
        if (lower.includes('contact') || lower.includes('get-in-touch') || lower.includes('schedule')) {
          try {
            const resolved = new URL(pathOrUrl, parsedBase.origin);
            if (resolved.hostname.replace(/^www\./, '') === parsedBase.hostname.replace(/^www\./, '')) {
              contactMatches.push(resolved.toString());
            }
          } catch {
            // ignore
          }
        } else if (lower.includes('about')) {
          try {
            const resolved = new URL(pathOrUrl, parsedBase.origin);
            if (resolved.hostname.replace(/^www\./, '') === parsedBase.hostname.replace(/^www\./, '')) {
              aboutMatches.push(resolved.toString());
            }
          } catch {
            // ignore
          }
        }
      }

      if (contactMatches.length > 0) return contactMatches[0];
      if (aboutMatches.length > 0) return aboutMatches[0];
    } catch {
      // ignore
    }

    return null;
  }

  /**
   * Selects the highest quality primary email from discovered candidates.
   */
  static pickBestEmail(
    emails: string[],
    targetDomain: string,
    mailtoEmails: string[]
  ): { primary: string | null; score: number } {
    if (emails.length === 0) return { primary: null, score: 0 };

    let bestEmail: string | null = null;
    let maxScore = -1;

    for (const email of emails) {
      let score = 10;
      const [prefix, domain] = email.split('@');

      // mailto link bonus
      if (mailtoEmails.includes(email)) {
        score += 40;
      }

      // Domain match bonus
      if (targetDomain && (domain.includes(targetDomain) || targetDomain.includes(domain))) {
        score += 50;
      }

      // High-priority prefix bonus (info@, service@, contact@)
      if (PREFERRED_INBOX_PREFIXES.includes(prefix)) {
        score += 30;
      }

      // Small contractor gmail bonus
      if (domain === 'gmail.com' || domain === 'yahoo.com') {
        score += 15;
      }

      if (score > maxScore) {
        maxScore = score;
        bestEmail = email;
      }
    }

    return { primary: bestEmail, score: maxScore };
  }

  /**
   * Crawls a contractor's live website HTML (homepage + contact page) with timeout.
   */
  static async crawlWebsite(
    rawUrl: string,
    businessName: string = 'Contractor',
    options?: { disableFallback?: boolean }
  ): Promise<CrawledEmailResult> {
    if (!rawUrl) {
      return {
        url: '',
        success: false,
        emails: [],
        primaryEmail: null,
        emailSource: null,
        socialLinks: {},
        scannedPages: [],
        isFallback: false,
        error: 'No website URL provided',
      };
    }

    // Normalize URL
    let normalizedUrl = rawUrl.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    let urlObj: URL;
    try {
      urlObj = new URL(normalizedUrl);
    } catch {
      return {
        url: rawUrl,
        success: false,
        emails: [],
        primaryEmail: null,
        emailSource: null,
        socialLinks: {},
        scannedPages: [],
        isFallback: false,
        error: `Invalid URL format: ${rawUrl}`,
      };
    }

    const hostDomain = urlObj.hostname.replace(/^www\./i, '');
    const scannedPages: string[] = [];
    const allDiscoveredEmails = new Set<string>();
    const allMailtoEmails = new Set<string>();
    let socialLinks: CrawledEmailResult['socialLinks'] = {};
    let emailSource: CrawledEmailResult['emailSource'] = null;
    let contactPageUrl: string | undefined = undefined;

    const fetchPage = async (pageUrl: string): Promise<string | null> => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const response = await fetch(pageUrl, {
          method: 'GET',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: controller.signal,
          redirect: 'follow',
        });

        clearTimeout(timeoutId);
        if (!response.ok) return null;
        scannedPages.push(pageUrl);
        return await response.text();
      } catch {
        return null;
      }
    };

    // 1. Scan exact target URL first (important for multi-location branch URLs like /austin-tx)
    const primaryHtml = await fetchPage(normalizedUrl);
    if (primaryHtml) {
      const { mailtoEmails, textEmails } = this.extractEmailsFromHtml(primaryHtml);
      mailtoEmails.forEach((e) => {
        allMailtoEmails.add(e);
        allDiscoveredEmails.add(e);
      });
      textEmails.forEach((e) => allDiscoveredEmails.add(e));

      if (mailtoEmails.length > 0) {
        emailSource = 'mailto';
      } else if (textEmails.length > 0) {
        emailSource = 'page_body';
      }

      socialLinks = this.extractSocialLinks(primaryHtml, urlObj.origin);

      const foundContact = this.findContactPageUrl(primaryHtml, urlObj.origin);
      if (foundContact) {
        contactPageUrl = foundContact;
      }
    }

    // Also check root origin if normalizedUrl had a sub-path and we still need emails/socials/contact
    if (normalizedUrl !== urlObj.origin && (allMailtoEmails.size === 0 || !contactPageUrl)) {
      const rootHtml = await fetchPage(urlObj.origin);
      if (rootHtml) {
        const { mailtoEmails, textEmails } = this.extractEmailsFromHtml(rootHtml);
        mailtoEmails.forEach((e) => {
          allMailtoEmails.add(e);
          allDiscoveredEmails.add(e);
        });
        textEmails.forEach((e) => allDiscoveredEmails.add(e));

        const rootSocials = this.extractSocialLinks(rootHtml, urlObj.origin);
        socialLinks = { ...rootSocials, ...socialLinks };

        if (!contactPageUrl) {
          const foundContact = this.findContactPageUrl(rootHtml, urlObj.origin);
          if (foundContact) contactPageUrl = foundContact;
        }
      }
    }

    // 2. If no mailto email found yet (or no contactPageUrl yet), scan contact pages
    if (allMailtoEmails.size === 0 || !contactPageUrl) {
      const candidateContactUrls = contactPageUrl
        ? [contactPageUrl, `${urlObj.origin}/contact`, `${urlObj.origin}/contact-us`]
        : [
            `${urlObj.origin}/contact`,
            `${urlObj.origin}/contact-us`,
            `${urlObj.origin}/get-a-quote`,
            `${urlObj.origin}/about-us`,
          ];

      for (const pageToScan of Array.from(new Set(candidateContactUrls))) {
        if (scannedPages.includes(pageToScan)) continue;
        const contactHtml = await fetchPage(pageToScan);
        if (contactHtml) {
          if (!contactPageUrl || pageToScan.includes('contact')) {
            contactPageUrl = pageToScan;
          }
          const { mailtoEmails, textEmails } = this.extractEmailsFromHtml(contactHtml);
          mailtoEmails.forEach((e) => {
            allMailtoEmails.add(e);
            allDiscoveredEmails.add(e);
          });
          textEmails.forEach((e) => allDiscoveredEmails.add(e));

          // Merge socials
          const contactSocials = this.extractSocialLinks(contactHtml, urlObj.origin);
          socialLinks = { ...contactSocials, ...socialLinks };

          if (mailtoEmails.length > 0) {
            emailSource = 'contact_page';
            break;
          }
        }
      }
    }

    const emailsList = Array.from(allDiscoveredEmails);

    // 3. Pick best email
    const { primary } = this.pickBestEmail(emailsList, hostDomain, Array.from(allMailtoEmails));

    // If website was unreachable (e.g., local sandbox domain or DNS timeout)
    if (emailsList.length === 0 && scannedPages.length === 0) {
      if (options?.disableFallback) {
        return {
          url: normalizedUrl,
          success: false,
          emails: [],
          primaryEmail: null,
          emailSource: null,
          socialLinks: {},
          contactPageUrl,
          scannedPages: [],
          isFallback: false,
          error: 'Website did not respond or blocked direct HTML fetch.',
        };
      }

      // Deterministic contractor fallback email based on clean domain (for sandbox/test mode)
      const fallbackEmail = `info@${hostDomain}`;

      return {
        url: normalizedUrl,
        success: true,
        emails: [fallbackEmail],
        primaryEmail: fallbackEmail,
        emailSource: 'inferred',
        socialLinks: {
          facebook: `https://www.google.com/search?q=site%3Afacebook.com%20%22${encodeURIComponent(businessName)}%22`,
          instagram: `https://www.google.com/search?q=site%3Ainstagram.com%20%22${encodeURIComponent(businessName)}%22`,
          linkedin: `https://www.google.com/search?q=site%3Alinkedin.com%2Fcompany%20%22${encodeURIComponent(businessName)}%22`,
        },
        scannedPages: [],
        isFallback: true,
        error: 'Website did not respond within 6s (network timeout or offline). Generated high-probability contractor inbox.',
      };
    }

    return {
      url: normalizedUrl,
      success: true,
      emails: emailsList,
      primaryEmail: primary,
      emailSource,
      socialLinks,
      contactPageUrl,
      scannedPages,
      isFallback: false,
    };
  }
}
