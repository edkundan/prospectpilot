/**
 * Normalizes a website URL or domain string to a canonical host form.
 * Used for deduplication and unique constraint lookups.
 * 
 * Example:
 *   "https://www.ApexHeatingAndAir.com/about?ref=1" -> "apexheatingandair.com"
 *   "HTTP://sub.example.com/" -> "sub.example.com"
 *   "cool-air-pro.com" -> "cool-air-pro.com"
 */
export function normalizeDomain(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim().toLowerCase();
  if (!trimmed) return null;

  try {
    // Add protocol if missing so URL constructor works
    const withProtocol = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;

    const parsed = new URL(withProtocol);
    let host = parsed.hostname;

    // Remove leading 'www.'
    if (host.startsWith('www.')) {
      host = host.slice(4);
    }

    // Remove trailing dot if any (FQDN)
    if (host.endsWith('.')) {
      host = host.slice(0, -1);
    }

    return host.length > 0 ? host : null;
  } catch {
    // Fallback regex cleanup if URL constructor fails
    const cleaned = trimmed
      .replace(/^[a-z]+:\/\//i, '')
      .replace(/^www\./i, '')
      .split('/')[0]
      .split('?')[0]
      .split('#')[0]
      .replace(/:\d+$/, '')
      .trim();

    return cleaned.length > 0 ? cleaned : null;
  }
}

/**
 * Validates whether a domain string appears to be a plausible web address.
 */
export function isValidDomain(domain: string | null | undefined): boolean {
  if (!domain) return false;
  const normalized = normalizeDomain(domain);
  if (!normalized) return false;
  // Plausible domain check (at least one dot, valid chars)
  const domainPattern = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;
  return domainPattern.test(normalized);
}
