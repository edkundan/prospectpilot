/**
 * Safe API Client & JSON parser
 * Guarantees that non-JSON responses (such as "Internal Server Error" 500 plain text)
 * never crash with SyntaxError: Unexpected token 'I', "Internal S"... is not valid JSON.
 */

export interface SafeFetchResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function safeFetchJson<T = unknown>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<SafeFetchResult<T>> {
  try {
    const res = await fetch(input, init);
    const text = await res.text();

    let json: Record<string, unknown> | null = null;
    if (text && text.trim().length > 0) {
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        // Non-JSON response (e.g. plain text "Internal Server Error" or HTML error boundary)
        return {
          ok: false,
          status: res.status,
          error:
            res.status >= 500
              ? `Server temporarily unavailable (${res.status}). Please try again in a few moments.`
              : text.slice(0, 150) || `Request failed (${res.status})`,
        };
      }
    }

    if (!res.ok) {
      const errMsg =
        typeof json?.error === 'string'
          ? json.error
          : typeof json?.message === 'string'
          ? json.message
          : `Request failed with status ${res.status}`;

      return {
        ok: false,
        status: res.status,
        data: (json?.data as T) || undefined,
        error: errMsg,
      };
    }

    const payload =
      json !== null && typeof json === 'object' && 'data' in json
        ? (json.data as T)
        : (json as unknown as T);

    return {
      ok: true,
      status: res.status,
      data: payload,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network connection failed';
    return {
      ok: false,
      status: 0,
      error: msg,
    };
  }
}
