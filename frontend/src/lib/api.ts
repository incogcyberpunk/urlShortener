/**
 * API Layer for Snipurl
 * Typed fetch wrapper for backend communication
 * Handles JSON responses and error normalization
 */

// vite.config.ts fails any build without VITE_API_BASE_URL, so the localhost fallback
// only exists in the dev server and never ships in a production bundle.
const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '')
).replace(/\/+$/, '');

interface ApiError {
  error: string;
}

export interface CreatedLink {
  shortCode: string;
  shortUrl: string;
  /** Secret that authorizes deleting the link. The API returns it only once, at creation. */
  managementToken: string;
  expiresAt: string;
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/**
 * POST a JSON body and parse the JSON response.
 * Non-2xx responses throw an Error carrying the API's `error` message.
 */
async function postJson<T>(path: string, body: unknown, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method: 'POST',
    headers: { ...JSON_HEADERS, ...init.headers },
    body: JSON.stringify(body),
  });
  const text = await response.text();

  if (!response.ok) {
    let message = text;
    try {
      message = (JSON.parse(text) as ApiError).error || text;
    } catch {
      // Plain-text error body
    }
    throw new Error(message || `HTTP ${response.status}`);
  }

  return JSON.parse(text) as T;
}

/**
 * Shorten a long URL (auto-generated short code)
 */
export function shorten(longUrl: string): Promise<CreatedLink> {
  return postJson<CreatedLink>('/shorten', { longUrl });
}

/**
 * Shorten a URL with a custom code
 */
export function shortenCustom(
  customCode: string,
  longUrl: string,
  signal?: AbortSignal
): Promise<CreatedLink> {
  return postJson<CreatedLink>('/custom', { customCode, longUrl }, { signal });
}

/**
 * Delete a short URL. Requires the management token returned when it was created.
 */
export function deleteShort(
  shortCode: string,
  managementToken: string,
  signal?: AbortSignal
): Promise<{ message: string }> {
  return postJson<{ message: string }>('/delete', { shortCode }, {
    headers: { Authorization: `Bearer ${managementToken}` },
    signal,
  });
}

/**
 * Get the API base host (for demo animation)
 */
export function getApiHost(): string {
  try {
    const url = new URL(API_BASE_URL);
    return url.host;
  } catch {
    return API_BASE_URL;
  }
}
