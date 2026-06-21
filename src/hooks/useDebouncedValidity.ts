import { useEffect, useState } from "react";

/**
 * Runs `validate(value)` after the user stops changing `value` for `delay` ms.
 * Returns:
 *   - null  → empty input or not checked yet (no verdict to show)
 *   - true  → valid
 *   - false → invalid
 */
export function useDebouncedValidity(
  value: string,
  validate: (value: string) => boolean,
  delay = 1000,
): boolean | null {
  const [valid, setValid] = useState<boolean | null>(null);

  useEffect(() => {
    if (!value) {
      setValid(null);
      return;
    }
    const id = window.setTimeout(() => setValid(validate(value)), delay);
    return () => window.clearTimeout(id);
  }, [value, validate, delay]);

  return valid;
}
