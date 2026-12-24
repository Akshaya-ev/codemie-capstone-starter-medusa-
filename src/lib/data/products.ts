"use server"

import { sdk } from "@lib/config"
import { PRICE_SORT_CHUNK, PRODUCT_LIMIT } from "@lib/util/pagination"
import { sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
}: {
  pageParam?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  countryCode?: string
  regionId?: string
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
        cache: "force-cache",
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
 * - sortBy "created_at": a single backend request, newest first, paginated by the backend.
 * - any other sort (price): interim path that fetches the first PRICE_SORT_CHUNK products,
 *   sorts them in memory and slices the requested page.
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
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1
  const limit = queryParams?.limit || PRODUCT_LIMIT

  if (sortBy === "created_at") {
    const { response, nextPage } = await listProducts({
      pageParam: safePage,
      queryParams: { ...queryParams, limit, order: "-created_at" },
      countryCode,
    })

    return { response, nextPage, queryParams }
  }

  // INTERIM: only the first PRICE_SORT_CHUNK (100) products are sorted in memory.
  // Removed in PR 3 (EPMCDMETST-82059).
  const {
    response: { products, count },
  } = await listProducts({
    pageParam: 1,
    queryParams: {
      ...queryParams,
      limit: PRICE_SORT_CHUNK,
    },
    countryCode,
  })

  const sortedProducts = sortProducts(products, sortBy)

  const paginatedProducts = sortedProducts.slice(
    (safePage - 1) * limit,
    safePage * limit
  )

  const nextPage = count > safePage * limit ? safePage + 1 : null

  return {
    response: {
      products: paginatedProducts,
      count,
    },
    nextPage,
    queryParams,
  }
}
