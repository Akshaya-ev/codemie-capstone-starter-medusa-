import { describe, expect, it } from "vitest"
import { HttpTypes } from "@medusajs/types"
import {
  getMinPrice,
  isSortOption,
  normalizeSort,
  sortProducts,
} from "@lib/util/sort-products"

function product(
  id: string | undefined,
  created_at: string | undefined,
  prices?: (number | undefined)[]
) {
  return {
    id,
    created_at,
    variants: prices
      ? prices.map((amount) => ({
          calculated_price:
            amount === undefined ? {} : { calculated_amount: amount },
        }))
      : undefined,
  } as unknown as HttpTypes.StoreProduct
}

const ids = (list: HttpTypes.StoreProduct[]) => list.map((p) => p.id)

describe("normalizeSort", () => {
  it.each(["created_at", "price_asc", "price_desc"])("keeps %s", (v) => {
    expect(normalizeSort(v)).toBe(v)
  })

  it.each([
    undefined,
    "",
    "foo",
    "PRICE_ASC",
    "price_asc ",
    "__proto__",
  ])("falls back to created_at for %j", (v) => {
    expect(normalizeSort(v)).toBe("created_at")
  })

  it("uses the first element of an array", () => {
    expect(normalizeSort(["price_desc", "x"])).toBe("price_desc")
  })

  it("falls back for an empty array and an invalid first element", () => {
    expect(normalizeSort([])).toBe("created_at")
    expect(normalizeSort(["x", "price_asc"])).toBe("created_at")
  })
})

describe("isSortOption", () => {
  it.each(["created_at", "price_asc", "price_desc"])("true for %s", (v) => {
    expect(isSortOption(v)).toBe(true)
  })

  it.each([null, undefined, 5, {}, [], "", "foo", "Price_Asc"])(
    "false for %j",
    (v) => {
      expect(isSortOption(v)).toBe(false)
    }
  )
})

describe("getMinPrice", () => {
  it("returns the minimum across variants", () => {
    expect(getMinPrice(product("a", "2024-01-01", [30, 10, 20]))).toBe(10)
  })

  it("treats 0 as a price", () => {
    expect(getMinPrice(product("a", "2024-01-01", [5, 0]))).toBe(0)
  })

  it("ignores variants without an amount", () => {
    expect(getMinPrice(product("a", "2024-01-01", [undefined, 7]))).toBe(7)
  })

  it("ignores non-finite amounts", () => {
    expect(getMinPrice(product("a", "2024-01-01", [NaN, Infinity, 9]))).toBe(9)
  })

  it("returns null without variants", () => {
    expect(getMinPrice(product("a", "2024-01-01", undefined))).toBeNull()
    expect(getMinPrice(product("a", "2024-01-01", []))).toBeNull()
  })

  it("returns null when every variant is unpriced", () => {
    expect(
      getMinPrice(product("a", "2024-01-01", [undefined, undefined]))
    ).toBeNull()
  })
})

describe("sortProducts price sorts", () => {
  const list = () => [
    product("p30", "2024-01-03", [30]),
    product("none", "2024-01-09", undefined),
    product("p10", "2024-01-01", [10, 50]),
    product("unpriced", "2024-01-08", [undefined]),
    product("p20", "2024-01-02", [20]),
  ]

  it("price_asc: ascending, unpriced and variant-less last", () => {
    expect(ids(sortProducts(list(), "price_asc"))).toEqual([
      "p10",
      "p20",
      "p30",
      "none",
      "unpriced",
    ])
  })

  it("price_desc: descending, unpriced still last", () => {
    expect(ids(sortProducts(list(), "price_desc"))).toEqual([
      "p30",
      "p20",
      "p10",
      "none",
      "unpriced",
    ])
  })

  it("a product priced 0 is first in asc and last among priced in desc", () => {
    const withZero = [
      product("p5", "2024-01-01", [5]),
      product("zero", "2024-01-02", [0]),
      product("p9", "2024-01-03", [9]),
      product("none", "2024-01-04", []),
    ]
    expect(ids(sortProducts(withZero, "price_asc"))).toEqual([
      "zero",
      "p5",
      "p9",
      "none",
    ])
    expect(ids(sortProducts(withZero, "price_desc"))).toEqual([
      "p9",
      "p5",
      "zero",
      "none",
    ])
  })

  it("ties on price go newest first, then id ascending", () => {
    const tied = [
      product("c", "2024-01-01", [10]),
      product("b", "2024-01-05", [10]),
      product("a", "2024-01-05", [10]),
      product("d", "2024-01-03", [10]),
    ]
    expect(ids(sortProducts(tied, "price_asc"))).toEqual(["a", "b", "d", "c"])
    expect(ids(sortProducts(tied, "price_desc"))).toEqual(["a", "b", "d", "c"])
  })

  it("is deterministic for identical input", () => {
    const first = ids(sortProducts(list(), "price_asc"))
    const second = ids(sortProducts(list(), "price_asc"))
    expect(second).toEqual(first)
  })

  it("never depends on NaN when priced, unpriced and variant-less are mixed", () => {
    const mixed = [
      product("u1", "2024-01-01", [undefined]),
      product("p2", "2024-01-02", [2]),
      product("v1", "2024-01-03", undefined),
      product("p1", "2024-01-04", [1]),
      product("u2", "2024-01-05", [undefined, undefined]),
      product("p3", "2024-01-06", [undefined, 3]),
    ]
    expect(ids(sortProducts(mixed, "price_asc"))).toEqual([
      "p1",
      "p2",
      "p3",
      "u2",
      "v1",
      "u1",
    ])
    expect(ids(sortProducts(mixed, "price_desc"))).toEqual([
      "p3",
      "p2",
      "p1",
      "u2",
      "v1",
      "u1",
    ])
  })
})

describe("sortProducts created_at", () => {
  it("newest first", () => {
    const list = [
      product("old", "2024-01-01"),
      product("new", "2024-03-01"),
      product("mid", "2024-02-01"),
    ]
    expect(ids(sortProducts(list, "created_at"))).toEqual(["new", "mid", "old"])
  })

  it("ties on created_at go by id ascending", () => {
    const list = [
      product("b", "2024-01-01"),
      product("c", "2024-01-01"),
      product("a", "2024-01-01"),
    ]
    expect(ids(sortProducts(list, "created_at"))).toEqual(["a", "b", "c"])
  })

  it("missing or invalid created_at sorts last", () => {
    const list = [
      product("missing", undefined),
      product("dated", "2024-01-01"),
      product("invalid", "not-a-date"),
    ]
    expect(ids(sortProducts(list, "created_at"))).toEqual([
      "dated",
      "invalid",
      "missing",
    ])
  })

  it("an unknown sortBy value behaves like created_at", () => {
    const list = [
      product("old", "2024-01-01", [1]),
      product("new", "2024-03-01", [9]),
    ]
    expect(
      ids(sortProducts(list, "bogus" as unknown as "created_at"))
    ).toEqual(["new", "old"])
  })

  it("treats a missing id as an empty string", () => {
    const list = [
      product("a", "2024-01-01"),
      product(undefined, "2024-01-01"),
    ]
    expect(ids(sortProducts(list, "created_at"))).toEqual([undefined, "a"])
  })
})

describe("sortProducts purity", () => {
  it("does not mutate the input array or the products", () => {
    const list = [
      product("p30", "2024-01-03", [30]),
      product("p10", "2024-01-01", [10]),
      product("p20", "2024-01-02", [20]),
    ]
    const before = [...list]
    const keysBefore = list.map((p) => Object.keys(p))

    const result = sortProducts(list, "price_asc")

    expect(list).toEqual(before)
    list.forEach((p, i) => expect(p).toBe(before[i]))
    expect(list.map((p) => Object.keys(p))).toEqual(keysBefore)
    list.forEach((p) => expect(p).not.toHaveProperty("_minPrice"))
    expect(result).not.toBe(list)
  })

  it("returns a new array for every sort", () => {
    const list = [product("a", "2024-01-01", [1])]
    expect(sortProducts(list, "created_at")).not.toBe(list)
    expect(sortProducts(list, "price_desc")).not.toBe(list)
  })

  it("handles an empty array and a single product", () => {
    expect(sortProducts([], "price_asc")).toEqual([])
    expect(sortProducts([], "created_at")).toEqual([])
    const one = [product("a", "2024-01-01", [1])]
    expect(ids(sortProducts(one, "price_desc"))).toEqual(["a"])
  })
})
