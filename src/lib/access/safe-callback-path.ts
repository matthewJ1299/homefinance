const BASE = "http://app.invalid";

/**
 * A same-origin path to go to after sign-in, or the fallback.
 *
 * Checked on the parsed result, not the text: browsers drop tabs and newlines,
 * treat "\" as "/", and collapse "/./", so "/\t/evil.com" and "/.//evil.com"
 * both look relative and are not.
 */
export function safeCallbackPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/")) return fallback;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE || url.pathname.startsWith("//")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
