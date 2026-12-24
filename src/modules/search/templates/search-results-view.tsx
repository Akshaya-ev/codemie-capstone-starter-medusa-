import { HttpTypes } from "@medusajs/types"
import InteractiveLink from "@modules/common/components/interactive-link"
import ProductPreview from "@modules/products/components/product-preview"
import { Pagination } from "@modules/store/components/pagination"

type Props =
  | {
      status: "populated"
      q: string
      count: number
      products: HttpTypes.StoreProduct[]
      region: HttpTypes.StoreRegion
      page: number
      totalPages: number
    }
  | { status: "empty" | "error"; q: string }

export default function SearchResultsView(props: Props) {
  if (props.status === "populated") {
    const { q, count, products, region, page, totalPages } = props

    return (
      <div>
        <div className="mb-8 text-2xl-semi">
          <h1 data-testid="search-page-title">
            Search results for “{q}” (
            <span data-testid="search-result-count">{count}</span>)
          </h1>
        </div>
        <ul
          className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-x-6 gap-y-8"
          data-testid="search-results-list"
        >
          {products.map((p) => (
            <li key={p.id}>
              <ProductPreview product={p} region={region} />
            </li>
          ))}
        </ul>
        {totalPages > 1 && (
          <Pagination
            data-testid="product-pagination"
            page={page}
            totalPages={totalPages}
          />
        )}
      </div>
    )
  }

  if (props.status === "empty") {
    return (
      <div className="flex flex-col gap-y-4" data-testid="search-no-results">
        <p>No products found for “{props.q}”.</p>
        <InteractiveLink href="/store" data-testid="search-no-results-link">
          Browse all products
        </InteractiveLink>
      </div>
    )
  }

  return (
    <div
      className="flex flex-col gap-y-4"
      data-testid="search-error"
      role="alert"
    >
      <p>We couldn't load search results. Please try again.</p>
      <a
        data-testid="search-error-retry"
        href={`?${new URLSearchParams({ q: props.q }).toString()}`}
        className="text-ui-fg-interactive"
      >
        Try again
      </a>
    </div>
  )
}
