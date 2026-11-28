/**
 * Supabase Resilience Utility
 *
 * Detects whether an error is caused by unmigrated schema cache (PGRST205),
 * offline network conditions, DNS failure (ENOTFOUND), or connection timeouts.
 * Allows the application to gracefully fall back to local/cached state rather
 * than crashing the dashboard or API routes with 500 errors.
 */

export function isResilientFallbackError(error: unknown): boolean {
  if (!error) return false;

  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  return (
    code === 'PGRST205' ||
    msg.includes('schema cache') ||
    msg.includes('fetch failed') ||
    msg.includes('TypeError: fetch failed') ||
    msg.includes('ConnectTimeout') ||
    msg.includes('Connect Timeout') ||
    msg.includes('timeout') ||
    msg.includes('Timeout') ||
    msg.includes('ENOTFOUND') ||
    msg.includes('getaddrinfo') ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('undici') ||
    msg.includes('NetworkError') ||
    msg.includes('Failed to fetch')
  );
}
