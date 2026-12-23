import { beforeEach, describe, expect, it, vi } from "vitest"
import { HttpTypes } from "@medusajs/types"
import { sdk } from "@lib/config"
import { listProducts, listProductsWithSort } from "../products"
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

  describe("price sorts (bounded fetch)", () => {
    // Amounts equal the product index 0..total-1, served in scrambled order.
    // 37 is coprime with every total used below, so this is a permutation.
    function scrambled(total: number) {
      const products = makeProducts(total)
      return products.map((_, k) => products[(k * 37) % total])
    }

    function serve(all: HttpTypes.StoreProduct[]) {
      fetchMock.mockImplementation(async (_url, opts) => {
        const q = (opts as { query: Record<string, number> }).query
        return {
          products: all.slice(q.offset, q.offset + q.limit),
          count: all.length,
        }
      })
    }

    function amount(p: HttpTypes.StoreProduct) {
      return p.variants?.[0]?.calculated_price?.calculated_amount
    }

    function queries() {
      return fetchMock.mock.calls.map(
        (c) => (c[1] as { query: Record<string, unknown> }).query
      )
    }

    const range = (from: number, to: number) =>
      Array.from({ length: to - from }, (_, k) => from + k)

    it("count 130, price_asc page 1 reaches products beyond the first 100", async () => {
      serve(scrambled(130))
      const result = await listProductsWithSort({
        page: 1,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(queries().map((q) => [q.offset, q.limit])).toEqual([
        [0, 100],
        [100, 100],
      ])
      expect(result.response.products.map(amount)).toEqual(range(0, 12))
      expect(result.response.count).toBe(130)
      expect(result.nextPage).toBe(2)
    })

    it("count 130, last page and price_desc ends", async () => {
      serve(scrambled(130))
      const asc = await listProductsWithSort({
        page: 11,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(asc.response.products.map(amount)).toEqual(range(120, 130))
      expect(asc.nextPage).toBeNull()

      const descFirst = await listProductsWithSort({
        page: 1,
        sortBy: "price_desc",
        countryCode: "us",
      })
      expect(amount(descFirst.response.products[0])).toBe(129)
      expect(descFirst.response.products.map(amount)).toEqual(
        range(118, 130).reverse()
      )

      const descLast = await listProductsWithSort({
        page: 11,
        sortBy: "price_desc",
        countryCode: "us",
      })
      expect(descLast.response.products.map(amount)).toEqual(
        range(0, 10).reverse()
      )
      expect(descLast.nextPage).toBeNull()
    })

    it.each([
      [100, 1],
      [101, 2],
      [12, 1],
    ])("count %i makes %i fetch(es)", async (total, fetches) => {
      serve(scrambled(total))
      await listProductsWithSort({
        page: 1,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(fetches)
    })

    it("count 0 makes one fetch and returns an empty result", async () => {
      serve([])
      const result = await listProductsWithSort({
        page: 1,
        sortBy: "price_desc",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(result.response.products).toEqual([])
      expect(result.response.count).toBe(0)
      expect(result.nextPage).toBeNull()
    })

    it("count 600 is capped at 500 products but reports the true count", async () => {
      serve(scrambled(600))

      const page41 = await listProductsWithSort({
        page: 41,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(5)
      expect(queries().map((q) => q.offset)).toEqual([0, 100, 200, 300, 400])
      expect(page41.response.count).toBe(600)
      expect(page41.response.products).toHaveLength(12)
      expect(page41.nextPage).toBe(42)

      const page42 = await listProductsWithSort({
        page: 42,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(page42.response.products).toHaveLength(8)
      expect(page42.response.count).toBe(600)
      expect(page42.nextPage).toBeNull()

      const page43 = await listProductsWithSort({
        page: 43,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(page43.response.products).toHaveLength(0)
      expect(page43.nextPage).toBeNull()
    })

    it("never sends an order for price sorts", async () => {
      serve(scrambled(130))
      for (const sortBy of ["price_asc", "price_desc"] as const) {
        vi.clearAllMocks()
        serve(scrambled(130))
        await listProductsWithSort({
          page: 1,
          queryParams: { order: "created_at" },
          sortBy,
          countryCode: "us",
        })
        expect(fetchMock).toHaveBeenCalledTimes(2)
        for (const q of queries()) {
          expect(q).not.toHaveProperty("order")
        }
      }
    })

    it("an unknown sortBy behaves like created_at", async () => {
      mockFetch(makeProducts(12), 130)
      await listProductsWithSort({
        page: 1,
        sortBy: "foo" as unknown as "created_at",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(lastQuery().order).toBe("-created_at")
    })

    it("unpriced and variant-less products come last in both directions", async () => {
      const all = scrambled(130).map((p) => {
        const index = Number(p.id!.replace("prod_", ""))
        if (index < 125) return p
        // 125 and 126 have no variants, 127..129 have an unpriced variant
        return {
          ...p,
          variants: index < 127 ? [] : [{ calculated_price: {} }],
        } as unknown as HttpTypes.StoreProduct
      })
      const unpriced = ["prod_125", "prod_126", "prod_127", "prod_128", "prod_129"]
      serve(all)

      for (const sortBy of ["price_asc", "price_desc"] as const) {
        const result = await listProductsWithSort({
          page: 11,
          sortBy,
          countryCode: "us",
        })
        const tail = result.response.products.slice(-5).map((p) => p.id)
        expect([...tail].sort()).toEqual(unpriced)
      }
    })

    it("fetches chunks 2..n in one Promise.all after the first request", async () => {
      serve(scrambled(350))
      await listProductsWithSort({
        page: 1,
        sortBy: "price_asc",
        countryCode: "us",
      })
      expect(fetchMock).toHaveBeenCalledTimes(4)
      expect(queries().map((q) => q.offset)).toEqual([0, 100, 200, 300])
      expect(queries().every((q) => q.limit === 100)).toBe(true)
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

describe("listProducts cacheMode and q", () => {
  function options() {
    return fetchMock.mock.calls[0][1] as {
      cache: string
      next: unknown
      query: Record<string, unknown>
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    getRegionMock.mockResolvedValue({
      id: "reg_test",
    } as unknown as HttpTypes.StoreRegion)
    mockFetch(makeProducts(12), 25)
  })

  it("defaults to force-cache", async () => {
    await listProducts({ countryCode: "us" })
    expect(options().cache).toBe("force-cache")
  })

  it("passes no-store when requested", async () => {
    await listProducts({ countryCode: "us", cacheMode: "no-store" })
    expect(options().cache).toBe("no-store")
  })

  it("passes an explicit force-cache", async () => {
    await listProducts({ countryCode: "us", cacheMode: "force-cache" })
    expect(options().cache).toBe("force-cache")
  })

  it("sends q, limit and the page offset", async () => {
    await listProducts({
      pageParam: 1,
      queryParams: { q: "shirt", limit: 12 },
      countryCode: "us",
    })
    expect(options().query.q).toBe("shirt")
    expect(options().query.limit).toBe(12)
    expect(options().query.offset).toBe(0)

    vi.clearAllMocks()
    mockFetch(makeProducts(12), 25)
    await listProducts({
      pageParam: 3,
      queryParams: { q: "shirt", limit: 12 },
      countryCode: "us",
    })
    expect(options().query.q).toBe("shirt")
    expect(options().query.offset).toBe(24)
  })

  it("still passes the next option in both modes", async () => {
    await listProducts({ countryCode: "us" })
    expect(options()).toHaveProperty("next")

    vi.clearAllMocks()
    mockFetch(makeProducts(12), 25)
    await listProducts({ countryCode: "us", cacheMode: "no-store" })
    expect(options()).toHaveProperty("next")
  })

  it("still requires a country code or region id", async () => {
    await expect(listProducts({})).rejects.toThrow(
      "Country code or region ID is required"
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
