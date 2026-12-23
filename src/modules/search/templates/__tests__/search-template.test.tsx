import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { HttpTypes } from "@medusajs/types"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import SearchResultsView from "../search-results-view"
import SearchTemplate from "../index"

vi.mock("@lib/data/products", () => ({ listProducts: vi.fn() }))

vi.mock("@lib/data/regions", () => ({ getRegion: vi.fn() }))

vi.mock("@modules/products/components/product-preview", () => ({
  default: ({ product }: { product: { title: string } }) => (
    <span data-testid="preview">{product.title}</span>
  ),
}))

vi.mock("@modules/store/components/pagination", () => ({
  Pagination: ({
    page,
    totalPages,
  }: {
    page: number
    totalPages: number
  }) => (
    <div data-testid="product-pagination">
      {page}/{totalPages}
    </div>
  ),
}))

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND")
  }),
  useParams: () => ({ countryCode: "de" }),
}))

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string
    children?: React.ReactNode
    [x: string]: unknown
  }) => (
    <a href={href} data-testid={props["data-testid"] as string | undefined}>
      {children}
    </a>
  ),
}))

vi.mock("@modules/skeletons/templates/skeleton-product-grid", () => ({
  default: () => <div data-testid="skeleton-grid" />,
}))

// Replaces SearchResults for the SearchTemplate tests (case C). The real
// component is loaded with importActual for the SearchResults tests (case B).
vi.mock("../search-results", () => ({
  default: ({ q, page }: { q: string; page: number }) => (
    <div data-testid="results-stub" data-q={q} data-page={page} />
  ),
}))

const listMock = vi.mocked(listProducts)
const getRegionMock = vi.mocked(getRegion)

const region = { id: "reg_test" } as unknown as HttpTypes.StoreRegion

function makeProducts(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `prod_${i}`,
    title: `Product ${i}`,
  })) as unknown as HttpTypes.StoreProduct[]
}

function listResult(n: number, count: number) {
  return {
    response: { products: makeProducts(n), count },
    nextPage: null,
  }
}

async function actualSearchResults() {
  const mod = await vi.importActual<typeof import("../search-results")>(
    "../search-results"
  )
  return mod.default
}

beforeEach(() => {
  vi.clearAllMocks()
  getRegionMock.mockResolvedValue(region)
})

describe("SearchResultsView", () => {
  it("renders a populated page", () => {
    render(
      <SearchResultsView
        status="populated"
        q="shirt"
        count={25}
        products={makeProducts(12)}
        region={region}
        page={2}
        totalPages={3}
      />
    )

    expect(screen.getByTestId("search-page-title")).toHaveTextContent("shirt")
    expect(screen.getByTestId("search-result-count")).toHaveTextContent("25")
    expect(screen.getAllByTestId("preview")).toHaveLength(12)
    expect(screen.getByTestId("product-pagination")).toHaveTextContent("2/3")
  })

  it("hides pagination when there is one page", () => {
    render(
      <SearchResultsView
        status="populated"
        q="shirt"
        count={5}
        products={makeProducts(5)}
        region={region}
        page={1}
        totalPages={1}
      />
    )

    expect(screen.queryByTestId("product-pagination")).not.toBeInTheDocument()
  })

  it("renders a markup-like term as text only", () => {
    const q = "<script>alert(1)</script>"
    render(
      <SearchResultsView
        status="populated"
        q={q}
        count={1}
        products={makeProducts(1)}
        region={region}
        page={1}
        totalPages={1}
      />
    )

    const title = screen.getByTestId("search-page-title")
    expect(title).toHaveTextContent(q)
    expect(document.querySelector("script")).toBeNull()
    expect(
      Array.from(title.children).every(
        (el) => el.getAttribute("data-testid") === "search-result-count"
      )
    ).toBe(true)
    expect(title.querySelector("script")).toBeNull()
  })

  it("renders the empty state with a link to the catalogue", () => {
    render(<SearchResultsView status="empty" q="zzzzqq" />)

    const box = screen.getByTestId("search-no-results")
    expect(box).toHaveTextContent("No products found for")
    expect(box).toHaveTextContent("zzzzqq")
    expect(
      screen.getByTestId("search-no-results-link").getAttribute("href")
    ).toMatch(/\/store$/)
  })

  it("renders the error state with a retry link", () => {
    const q = 'a&b "x"'
    render(<SearchResultsView status="error" q={q} />)

    const alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent("We couldn't load search results.")

    const href = screen.getByTestId("search-error-retry").getAttribute("href")!
    expect(href.startsWith("?")).toBe(true)
    expect(new URLSearchParams(href.slice(1)).get("q")).toBe(q)
  })
})

describe("SearchResults", () => {
  it("calls notFound and fetches nothing when the region is missing", async () => {
    getRegionMock.mockResolvedValue(null as unknown as HttpTypes.StoreRegion)
    const SearchResults = await actualSearchResults()

    await expect(
      SearchResults({ q: "shirt", page: 1, countryCode: "zz" })
    ).rejects.toThrow("NEXT_NOT_FOUND")
    expect(listMock).not.toHaveBeenCalled()
  })

  it("renders a populated first page", async () => {
    listMock.mockResolvedValueOnce(listResult(12, 25))
    const SearchResults = await actualSearchResults()

    render(await SearchResults({ q: "shirt", page: 1, countryCode: "de" }))

    expect(listMock).toHaveBeenCalledTimes(1)
    expect(listMock).toHaveBeenCalledWith({
      pageParam: 1,
      queryParams: { q: "shirt", limit: 12 },
      countryCode: "de",
      cacheMode: "no-store",
    })
    expect(screen.getAllByTestId("preview")).toHaveLength(12)
    expect(screen.getByTestId("product-pagination")).toHaveTextContent("1/3")
  })

  it("falls back to the last page when the page is out of range", async () => {
    listMock
      .mockResolvedValueOnce(listResult(0, 25))
      .mockResolvedValueOnce(listResult(1, 25))
    const SearchResults = await actualSearchResults()

    render(await SearchResults({ q: "shirt", page: 99, countryCode: "de" }))

    expect(listMock).toHaveBeenCalledTimes(2)
    expect(listMock.mock.calls[1][0].pageParam).toBe(3)
    expect(screen.getByTestId("product-pagination")).toHaveTextContent("3/3")
  })

  it("shows the empty state for a count of 0", async () => {
    listMock.mockResolvedValueOnce(listResult(0, 0))
    const SearchResults = await actualSearchResults()

    render(await SearchResults({ q: "zzzzqq", page: 1, countryCode: "de" }))

    expect(listMock).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId("search-no-results")).toBeInTheDocument()
  })

  it("shows the error state and logs only the query length", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    listMock.mockRejectedValueOnce(new Error("boom"))
    const SearchResults = await actualSearchResults()
    const q = "secret-term"

    render(await SearchResults({ q, page: 1, countryCode: "de" }))

    expect(screen.getByTestId("search-error")).toBeInTheDocument()
    expect(spy).toHaveBeenCalledTimes(1)
    const args = spy.mock.calls[0]
    expect(args[1]).toEqual({ qLength: q.length })
    expect(JSON.stringify(args)).not.toContain(q)
    spy.mockRestore()
  })

  it("shows the error state when the refetch fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    listMock
      .mockResolvedValueOnce(listResult(0, 25))
      .mockRejectedValueOnce(new Error("boom"))
    const SearchResults = await actualSearchResults()

    render(await SearchResults({ q: "shirt", page: 99, countryCode: "de" }))

    expect(listMock).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId("search-error")).toBeInTheDocument()
    spy.mockRestore()
  })
})

describe("SearchTemplate", () => {
  it("shows the prompt and fetches nothing for a blank query", () => {
    render(<SearchTemplate q="" page={1} countryCode="de" />)

    expect(screen.getByTestId("search-container")).toBeInTheDocument()
    expect(
      screen.getByText("Enter a search term to find products.")
    ).toBeInTheDocument()
    expect(screen.getByRole("link").getAttribute("href")).toMatch(/\/store$/)
    expect(screen.queryByTestId("results-stub")).not.toBeInTheDocument()
    expect(getRegionMock).not.toHaveBeenCalled()
    expect(listMock).not.toHaveBeenCalled()
  })

  it("renders the results for a non-blank query", () => {
    render(<SearchTemplate q="shirt" page={2} countryCode="de" />)

    const stub = screen.getByTestId("results-stub")
    expect(stub).toHaveAttribute("data-q", "shirt")
    expect(stub).toHaveAttribute("data-page", "2")
    expect(
      screen.queryByText("Enter a search term to find products.")
    ).not.toBeInTheDocument()
  })
})
