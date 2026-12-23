"use server"

import { sdk } from "@lib/config"
import {
  PRICE_SORT_CHUNK,
  PRICE_SORT_FETCH_CAP,
  PRODUCT_LIMIT,
} from "@lib/util/pagination"
import { normalizeSort, sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
  cacheMode = "force-cache",
}: {
  pageParam?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  countryCode?: string
  regionId?: string
  cacheMode?: "force-cache" | "no-store"
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
}> => {
  if (!countryCode && !regionId) {
    throw new Error("Country code or region ID is required")
  }

  const limit = queryParams?.limit || 12
  const _pageParam = Math.max(pageParam, 1)
  const offset = _pageParam === 1 ? 0 : (_pageParam - 1) * limit

  let region: HttpTypes.StoreRegion | undefined | null

  if (countryCode) {
    region = await getRegion(countryCode)
  } else {
    region = await retrieveRegion(regionId!)
  }

  if (!region) {
    return {
      response: { products: [], count: 0 },
      nextPage: null,
    }
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("products")),
  }

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      `/store/products`,
      {
        method: "GET",
        query: {
          limit,
          offset,
          region_id: region?.id,
          fields:
            "*variants.calculated_price,+variants.inventory_quantity,*variants.images,+metadata,+tags,",
          ...queryParams,
        },
        headers,
        next,
        cache: cacheMode,
      }
    )
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null

      return {
        response: {
          products,
          count,
        },
        nextPage: nextPage,
        queryParams,
      }
    })
}

/**
 * Returns one page of products (page is 1-based).
 * - created_at is paginated by the backend (newest first, one request).
 * - Price sorts fetch up to PRICE_SORT_FETCH_CAP products in chunks of
 *   PRICE_SORT_CHUNK because the backend cannot order by price, sort them in
 *   memory, and slice the requested page. Beyond the cap the listing is limited
 *   (documented in the README, EPMCDMETST-82060).
 * nextPage is a page number, or null when there is no further page.
 */
export const listProductsWithSort = async ({
  page = 1,
  queryParams,
  sortBy = "created_at",
  countryCode,
}: {
  page?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
  sortBy?: SortOptions
  countryCode: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
}> => {
  const sort = normalizeSort(sortBy)
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1
  const limit = queryParams?.limit || PRODUCT_LIMIT

  if (sort === "created_at") {
    const { response, nextPage } = await listProducts({
      pageParam: safePage,
      queryParams: { ...queryParams, limit, order: "-created_at" },
      countryCode,
    })

    return { response, nextPage, queryParams }
  }

  // Never send an order to the backend for price sorts.
  const { order: _order, ...queryWithoutOrder } = queryParams ?? {}
  const chunkQuery = { ...queryWithoutOrder, limit: PRICE_SORT_CHUNK }

  const first = await listProducts({
    pageParam: 1,
    queryParams: chunkQuery,
    countryCode,
  })

  const count = first.response.count

  if (!count) {
    return { response: { products: [], count: 0 }, nextPage: null, queryParams }
  }

  const target = Math.min(count, PRICE_SORT_FETCH_CAP)
  const chunks = Math.ceil(target / PRICE_SORT_CHUNK)
  let all = first.response.products

  if (chunks > 1) {
    const rest = await Promise.all(
      Array.from({ length: chunks - 1 }, (_, i) =>
        listProducts({
          pageParam: i + 2,
          queryParams: chunkQuery,
          countryCode,
        })
      )
    )

    all = all.concat(...rest.map((r) => r.response.products))
  }

  const sorted = sortProducts(all, sort)
  const products = sorted.slice((safePage - 1) * limit, safePage * limit)

  return {
    response: { products, count },
    nextPage: safePage * limit < target ? safePage + 1 : null,
    queryParams,
  }
}
