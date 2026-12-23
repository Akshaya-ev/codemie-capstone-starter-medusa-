import { HttpTypes } from "@medusajs/types"
import type { SortOptions } from "@modules/store/components/refinement-list/sort-products"

export const SORT_OPTIONS = ["created_at", "price_asc", "price_desc"] as const

export function isSortOption(v: unknown): v is SortOptions {
  return typeof v === "string" && (SORT_OPTIONS as readonly string[]).includes(v)
}

/**
 * Normalises a raw `sortBy` search param. Arrays use their first element;
 * unknown, empty or missing values fall back to "created_at". Never throws.
 */
export function normalizeSort(raw: string | string[] | undefined): SortOptions {
  const value = Array.isArray(raw) ? raw[0] : raw

  return isSortOption(value) ? value : "created_at"
}

/**
 * Minimum numeric calculated_amount over the product's variants, or null when
 * there is no variant or none has a numeric price. 0 is a price.
 */
export function getMinPrice(product: HttpTypes.StoreProduct): number | null {
  let min: number | null = null

  for (const variant of product.variants ?? []) {
    const amount = variant?.calculated_price?.calculated_amount

    if (typeof amount === "number" && Number.isFinite(amount)) {
      if (min === null || amount < min) {
        min = amount
      }
    }
  }

  return min
}

function createdAtValue(product: HttpTypes.StoreProduct): number {
  const time = new Date(product.created_at as string).getTime()

  return Number.isFinite(time) ? time : 0
}

function compareNewestThenId(
  a: HttpTypes.StoreProduct,
  b: HttpTypes.StoreProduct
): number {
  const diff = createdAtValue(b) - createdAtValue(a)

  if (diff !== 0) {
    return diff
  }

  const idA = a.id ?? ""
  const idB = b.id ?? ""

  return idA < idB ? -1 : idA > idB ? 1 : 0
}

/**
 * Returns a new sorted array; the input array and its products are not mutated.
 * Price sorts put unpriced products last in both directions.
 */
export function sortProducts(
  products: HttpTypes.StoreProduct[],
  sortBy: SortOptions
): HttpTypes.StoreProduct[] {
  if (sortBy !== "price_asc" && sortBy !== "price_desc") {
    return [...products].sort(compareNewestThenId)
  }

  const prices = new Map<HttpTypes.StoreProduct, number | null>()
  products.forEach((product) => prices.set(product, getMinPrice(product)))

  const direction = sortBy === "price_asc" ? 1 : -1

  return [...products].sort((a, b) => {
    const priceA = prices.get(a) ?? null
    const priceB = prices.get(b) ?? null

    if (priceA === null && priceB !== null) return 1
    if (priceA !== null && priceB === null) return -1

    if (priceA !== null && priceB !== null && priceA !== priceB) {
      return priceA < priceB ? -direction : direction
    }

    return compareNewestThenId(a, b)
  })
}
