/**
 * Validators for Snipurl
 * Client-side validation matching backend requirements
 */

/**
 * Validate a URL
 * - Must be valid URL with http: or https: protocol
 * - Non-empty
 * - Max 2048 characters
 */
export function isValidUrl(value: string): boolean {
  if (!value || value.length === 0 || value.length > 2048) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validate a custom code
 * - Letters and digits only: [A-Za-z0-9]
 * - 1-15 characters
 * - No underscores, hyphens, or special characters
 */
export function isValidCustomCode(value: string): boolean {
  const regex = /^[A-Za-z0-9]{1,15}$/;
  return regex.test(value);
}

/**
 * Get error message for invalid URL
 */
export function getUrlErrorMessage(value: string): string | null {
  if (!value) {
    return 'URL is required';
  }
  if (value.length > 2048) {
    return 'URL is too long (max 2048 characters)';
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return 'URL must start with http:// or https://';
    }
  } catch {
    return 'Invalid URL format';
  }
  return null;
}

/**
 * Get error message for invalid custom code
 */
export function getCustomCodeErrorMessage(value: string): string | null {
  if (!value) {
    return 'Custom code is required';
  }
  if (value.length > 15) {
    return 'Custom code is too long (max 15 characters)';
  }
  if (!/^[A-Za-z0-9]{1,15}$/.test(value)) {
    return 'Custom code must contain only letters and numbers';
  }
  return null;
}
