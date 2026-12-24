import { beforeEach, describe, expect, it, vi } from "vitest"
import { HttpTypes } from "@medusajs/types"
import { sdk } from "@lib/config"
import { listProductsWithSort } from "../products"
import { getRegion } from "../regions"

vi.mock("@lib/config", () => ({
  sdk: { client: { fetch: vi.fn() } },
}))

vi.mock("../cookies", () => ({
  getAuthHeaders: async () => ({}),
  getCacheOptions: async () => ({}),
}))

vi.mock("../regions", () => ({
  getRegion: vi.fn(),
  retrieveRegion: vi.fn(async () => ({ id: "reg_test" })),
}))

const fetchMock = vi.mocked(sdk.client.fetch)
const getRegionMock = vi.mocked(getRegion)

function makeProducts(n: number, startIndex = 0) {
  return Array.from({ length: n }, (_, k) => {
    const i = startIndex + k
    return {
      id: `prod_${i}`,
      title: `Product ${i}`,
      created_at: new Date(2024, 0, 1 + i).toISOString(),
      variants: [{ calculated_price: { calculated_amount: i } }],
    }
  }) as unknown as HttpTypes.StoreProduct[]
}

function mockFetch(products: HttpTypes.StoreProduct[], count: number) {
  fetchMock.mockResolvedValue({ products, count })
}

function lastQuery() {
  const call = fetchMock.mock.calls[0]
  return (call[1] as { query: Record<string, unknown> }).query
}

describe("listProductsWithSort", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getRegionMock.mockResolvedValue({
      id: "reg_test",
    } as unknown as HttpTypes.StoreRegion)
  })

  describe("created_at", () => {
    it("page 1 makes one backend call with newest-first order", async () => {
      const products = makeProducts(12)
      mockFetch(products, 130)

      const result = await listProductsWithSort({
        page: 1,
        sortBy: "created_at",
        countryCode: "us",
      })

      expect(fetchMock).toHaveBeenCalledTimes(1)
      const query = lastQuery()
      expect(query.limit).toBe(12)
      expect(query.offset).toBe(0)
      expect(query.order).toBe("-created_at")
      expect(query.region_id).toBe("reg_test")
      expect(result.response.products).toEqual(products)
      expect(result.response.count).toBe(130)
      expect(result.nextPage).toBe(2)
    })

    it("computes offset and nextPage for middle and last pages", async () => {
      mockFetch(makeProducts(12), 130)
      let result = await listProductsWithSort({
        page: 3,
        sortBy: "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().offset).toBe(24)
      expect(result.nextPage).toBe(4)

      vi.clearAllMocks()
      mockFetch(makeProducts(10), 130)
      result = await listProductsWithSort({
        page: 11,
        sortBy: "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().offset).toBe(120)
      expect(result.nextPage).toBeNull()

      vi.clearAllMocks()
      mockFetch(makeProducts(12), 130)
      result = await listProductsWithSort({
        page: 10,
        sortBy: "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(result.nextPage).toBe(11)
    })

    it("defaults to page 1 when page is omitted", async () => {
      mockFetch(makeProducts(12), 130)
      await listProductsWithSort({ sortBy: "created_at", countryCode: "us" })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().offset).toBe(0)
    })

    it.each([0, -2, NaN, 1.7])("treats page %s as page 1", async (page) => {
      mockFetch(makeProducts(12), 130)
      await listProductsWithSort({
        page,
        sortBy: "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().offset).toBe(0)
    })

    it("overrides an order passed in queryParams", async () => {
      mockFetch(makeProducts(12), 130)
      await listProductsWithSort({
        page: 1,
        queryParams: { order: "created_at" },
        sortBy: "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().order).toBe("-created_at")
    })

    it("returns an empty list for an out-of-range page", async () => {
      mockFetch([], 130)
      const result = await listProductsWithSort({
        page: 99,
        sortBy: "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().offset).toBe(1176)
      expect(result.response.products).toEqual([])
      expect(result.response.count).toBe(130)
      expect(result.nextPage).toBeNull()
    })

    it("respects a limit from queryParams", async () => {
      mockFetch(makeProducts(24), 130)
      await listProductsWithSort({
        page: 2,
        queryParams: { limit: 24 },
        sortBy: "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().limit).toBe(24)
      expect(lastQuery().offset).toBe(24)
    })
  })

  describe("price sorts (interim path)", () => {
    // 100 products, distinct amounts 0..99 in scrambled order
    function scrambled() {
      const products = makeProducts(100)
      return products
        .map((_, k) => products[(k * 37) % 100])
        .reverse() as HttpTypes.StoreProduct[]
    }

    function amount(p: HttpTypes.StoreProduct) {
      return p.variants?.[0]?.calculated_price?.calculated_amount
    }

    it("price_asc page 2 returns items 12..23 of the ascending sort", async () => {
      mockFetch(scrambled(), 130)
      const result = await listProductsWithSort({
        page: 2,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().limit).toBe(100)
      expect(lastQuery().offset).toBe(0)
      expect(result.response.products.map(amount)).toEqual(
        Array.from({ length: 12 }, (_, k) => 12 + k)
      )
      expect(result.response.count).toBe(130)
      expect(result.nextPage).toBe(3)
    })

    it("price_desc page 1 starts with the highest", async () => {
      mockFetch(scrambled(), 130)
      const result = await listProductsWithSort({
        page: 1,
        sortBy: "price_desc",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(amount(result.response.products[0])).toBe(99)
    })

    it("only the first 100 products are reachable (documented interim limit)", async () => {
      mockFetch(scrambled(), 130)
      const page9 = await listProductsWithSort({
        page: 9,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(page9.response.products).toHaveLength(4)

      mockFetch(scrambled(), 130)
      const page10 = await listProductsWithSort({
        page: 10,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(page10.response.products).toHaveLength(0)
    })
  })

  it("returns an empty result without fetching when the region is missing", async () => {
    getRegionMock.mockResolvedValue(null as unknown as HttpTypes.StoreRegion)

    const result = await listProductsWithSort({
      page: 1,
      sortBy: "created_at",
      countryCode: "zz",
    })

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.response.products).toEqual([])
    expect(result.response.count).toBe(0)
    expect(result.nextPage).toBeNull()
  })
})
