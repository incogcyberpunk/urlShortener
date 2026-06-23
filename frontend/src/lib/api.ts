/**
 * API Layer for Snipurl
 * Typed fetch wrapper for backend communication
 * Handles plain-text and JSON responses, error normalization
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

interface ApiError {
  error: string;
}

/**
 * Shorten a long URL (auto-generated short code)
 */
export async function shorten(
  longUrl: string,
): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/shorten`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ longUrl }),
    });

    if (!response.ok) {
      const text = await response.text();
      try {
        const json = JSON.parse(text) as ApiError;
        throw new Error(json.error || `HTTP ${response.status}`);
      } catch {
        throw new Error(text || `HTTP ${response.status}`);
      }
    }

    const text = await response.text();
    return text.trim();
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error('Failed to shorten URL');
  }
}

/**
 * Shorten a URL with a custom code
 */
export async function shortenCustom(
  customCode: string,
  longUrl: string,
  signal?: AbortSignal
): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/custom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customCode, longUrl }),
      signal,
    });

    if (!response.ok) {
      const text = await response.text();
      try {
        const json = JSON.parse(text) as ApiError;
        throw new Error(json.error || `HTTP ${response.status}`);
      } catch {
        throw new Error(text || `HTTP ${response.status}`);
      }
    }

    const text = await response.text();
    return text.trim();
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error('Failed to create custom short URL');
  }
}

/**
 * Delete a short URL by its code
 */
export async function deleteShort(
  shortCode: string,
  signal?: AbortSignal
): Promise<{ message: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shortCode }),
      signal,
    });

    if (!response.ok) {
      const text = await response.text();
      try {
        const json = JSON.parse(text) as ApiError;
        throw new Error(json.error || `HTTP ${response.status}`);
      } catch {
        throw new Error(text || `HTTP ${response.status}`);
      }
    }

    const json = (await response.json()) as { message: string };
    return json;
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error('Failed to delete short URL');
  }
}

/**
 * Get the API base host (for demo animation)
 */
export function getApiHost(): string {
  try {
    const url = new URL(API_BASE_URL);
    return url.host;
  } catch {
    return 'localhost:8000';
  }
}
