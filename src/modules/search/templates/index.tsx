import { Suspense } from "react"

import InteractiveLink from "@modules/common/components/interactive-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"

import SearchResults from "./search-results"

export function SearchLoading({ q }: { q: string }) {
  return (
    <div>
      <div className="mb-8 text-2xl-semi">
        <h1 data-testid="search-page-title">Search results for “{q}”</h1>
      </div>
      <SkeletonProductGrid />
    </div>
  )
}

const SearchTemplate = ({
  q,
  page,
  countryCode,
}: {
  q: string
  page: number
  countryCode: string
}) => {
  return (
    <div className="content-container py-6" data-testid="search-container">
      {!q ? (
        <div className="flex flex-col gap-y-4" data-testid="search-empty-prompt">
          <p>Enter a search term to find products.</p>
          <InteractiveLink href="/store">Browse all products</InteractiveLink>
        </div>
      ) : (
        <Suspense fallback={<SearchLoading q={q} />}>
          <SearchResults q={q} page={page} countryCode={countryCode} />
        </Suspense>
      )}
    </div>
  )
}

export default SearchTemplate
