// Search query helpers. Pure, no imports. Encoding is done with URLSearchParams
// at the call sites; this module never escapes or encodes anything.

export const SEARCH_QUERY_MAX_LENGTH = 100

/**
 * Turns a raw `q` value into a clean search term.
 * - arrays use their first element; null, undefined and non-strings give ""
 * - runs of whitespace collapse to one space, the result is trimmed
 * - truncated to SEARCH_QUERY_MAX_LENGTH code points (surrogate pairs are
 *   never split), then trimmed again
 * Never throws. Does not strip % or _.
 */
export function normalizeQuery(
  raw: string | string[] | null | undefined
): string {
  const value = Array.isArray(raw) ? raw[0] : raw

  if (typeof value !== "string") {
    return ""
  }

  const collapsed = value.replace(/\s+/g, " ").trim()

  return Array.from(collapsed).slice(0, SEARCH_QUERY_MAX_LENGTH).join("").trim()
}
