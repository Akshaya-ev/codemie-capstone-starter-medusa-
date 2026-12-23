// Pagination helpers. They live in src/lib/util (not src/lib/data/products.ts)
// because that file is a "use server" file, which may only export async functions.

export const PRODUCT_LIMIT = 12

// Internal guard against absurd page numbers.
export const MAX_PAGE = 10_000

// Size of each backend request used by price sorts.
export const PRICE_SORT_CHUNK = 100

// Assumption A6: the most products a price-sorted listing considers; one constant.
export const PRICE_SORT_FETCH_CAP = 500

/**
 * Parses a raw `page` search param into a valid page number (>= 1).
 * Anything that is not a plain non-negative integer string falls back to 1.
 * Never throws.
 */
export function parsePage(
  raw: string | string[] | undefined,
  totalPages?: number
): number {
  const value = Array.isArray(raw) ? raw[0] : raw

  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) {
    return 1
  }

  let page = Number(value)

  if (!Number.isFinite(page) || page < 1) {
    return 1
  }

  page = Math.min(page, MAX_PAGE)

  if (typeof totalPages === "number" && !Number.isNaN(totalPages)) {
    page = Math.min(page, Math.max(totalPages, 1))
  }

  return page
}

/**
 * Number of pages needed for `count` items. Returns 0 for invalid input.
 */
export function getTotalPages(
  count: number,
  limit: number = PRODUCT_LIMIT
): number {
  if (!Number.isFinite(count) || !(count > 0) || !(limit > 0)) {
    return 0
  }

  return Math.ceil(count / limit)
}
