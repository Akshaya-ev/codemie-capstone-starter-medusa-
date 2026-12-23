import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { HttpTypes } from "@medusajs/types"
import { listProductsWithSort } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import PaginatedProducts from "../paginated-products"

vi.mock("@lib/data/products", () => ({
  listProductsWithSort: vi.fn(),
}))

vi.mock("@lib/data/regions", () => ({
  getRegion: vi.fn(),
}))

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

const listMock = vi.mocked(listProductsWithSort)
const getRegionMock = vi.mocked(getRegion)

function result(n: number, count: number) {
  const products = Array.from({ length: n }, (_, i) => ({
    id: `prod_${i}`,
    title: `Product ${i}`,
  })) as unknown as HttpTypes.StoreProduct[]

  return {
    response: { products, count },
    nextPage: null,
  }
}

async function renderComponent(props: {
  page: number
  sortBy?: "created_at" | "price_asc" | "price_desc"
  countryCode?: string
}) {
  const ui = await PaginatedProducts({
    countryCode: "us",
    ...props,
  })
  return render(ui as React.ReactElement)
}

describe("PaginatedProducts", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getRegionMock.mockResolvedValue({
      id: "reg_test",
    } as unknown as HttpTypes.StoreRegion)
  })

  it("renders an in-range page with a single data call", async () => {
    listMock.mockResolvedValueOnce(result(12, 130))

    await renderComponent({ page: 2, sortBy: "created_at" })

    expect(listMock).toHaveBeenCalledTimes(1)
    const args = listMock.mock.calls[0][0]
    expect(args.page).toBe(2)
    expect(args.queryParams?.limit).toBe(12)
    expect(screen.getAllByTestId("preview")).toHaveLength(12)
    expect(screen.getByTestId("product-pagination")).toHaveTextContent("2/11")
  })

  it("falls back to the last page when the page is out of range", async () => {
    listMock
      .mockResolvedValueOnce(result(0, 130))
      .mockResolvedValueOnce(result(10, 130))

    await renderComponent({ page: 99, sortBy: "created_at" })

    expect(listMock).toHaveBeenCalledTimes(2)
    expect(listMock.mock.calls[1][0].page).toBe(11)
    expect(screen.getByTestId("product-pagination")).toHaveTextContent("11/11")
    expect(screen.getAllByTestId("preview")).toHaveLength(10)
  })

  it("hides pagination when there is only one page", async () => {
    listMock.mockResolvedValueOnce(result(12, 12))

    await renderComponent({ page: 1, sortBy: "created_at" })

    expect(screen.queryByTestId("product-pagination")).not.toBeInTheDocument()
  })

  it("does not refetch when the catalogue is empty", async () => {
    listMock.mockResolvedValueOnce(result(0, 0))

    await renderComponent({ page: 5, sortBy: "created_at" })

    expect(listMock).toHaveBeenCalledTimes(1)
    expect(screen.queryAllByTestId("preview")).toHaveLength(0)
    expect(screen.queryByTestId("product-pagination")).not.toBeInTheDocument()
  })

  it("returns null and fetches nothing when the region is missing", async () => {
    getRegionMock.mockResolvedValue(null as unknown as HttpTypes.StoreRegion)

    const ui = await PaginatedProducts({
      page: 1,
      sortBy: "created_at",
      countryCode: "zz",
    })

    expect(ui).toBeNull()
    expect(listMock).not.toHaveBeenCalled()
  })

  it("passes sortBy and countryCode through", async () => {
    listMock.mockResolvedValueOnce(result(12, 130))

    await renderComponent({ page: 1, sortBy: "price_asc", countryCode: "dk" })

    const args = listMock.mock.calls[0][0]
    expect(args.sortBy).toBe("price_asc")
    expect(args.countryCode).toBe("dk")
  })
})
