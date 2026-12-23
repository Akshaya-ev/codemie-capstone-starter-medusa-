import { notFound } from "next/navigation"

import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getTotalPages, PRODUCT_LIMIT } from "@lib/util/pagination"

import SearchResultsView from "./search-results-view"

export default async function SearchResults({
  q,
  page,
  countryCode,
}: {
  q: string
  page: number
  countryCode: string
}) {
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  try {
    let {
      response: { products, count },
    } = await listProducts({
      pageParam: page,
      queryParams: { q, limit: PRODUCT_LIMIT },
      countryCode,
      cacheMode: "no-store",
    })

    const totalPages = getTotalPages(count)
    let effectivePage = page

    if (count > 0 && page > totalPages) {
      effectivePage = totalPages
      ;({
        response: { products, count },
      } = await listProducts({
        pageParam: effectivePage,
        queryParams: { q, limit: PRODUCT_LIMIT },
        countryCode,
        cacheMode: "no-store",
      }))
    }

    if (count === 0) {
      return <SearchResultsView status="empty" q={q} />
    }

    return (
      <SearchResultsView
        status="populated"
        q={q}
        count={count}
        products={products}
        region={region}
        page={effectivePage}
        totalPages={totalPages}
      />
    )
  } catch {
    console.error("Search request failed", { qLength: q.length })
    return <SearchResultsView status="error" q={q} />
  }
}
