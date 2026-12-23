import { describe, expect, it } from "vitest"
import {
  getTotalPages,
  MAX_PAGE,
  parsePage,
  PRICE_SORT_CHUNK,
  PRICE_SORT_FETCH_CAP,
  PRODUCT_LIMIT,
} from "@lib/util/pagination"

describe("price sort constants", () => {
  it("PRICE_SORT_FETCH_CAP is 500 and PRICE_SORT_CHUNK is 100", () => {
    expect(PRICE_SORT_FETCH_CAP).toBe(500)
    expect(PRICE_SORT_CHUNK).toBe(100)
  })
})

describe("PRODUCT_LIMIT", () => {
  it("equals 12", () => {
    expect(PRODUCT_LIMIT).toBe(12)
  })
})

describe("parsePage", () => {
  it.each([
    ["1", 1],
    ["2", 2],
    ["11", 11],
    ["007", 7],
  ])("parses valid value %j to %i", (raw, expected) => {
    expect(parsePage(raw)).toBe(expected)
  })

  it.each([undefined, "", "abc", "12abc", "-3", "1.5", "0", " 2"])(
    "falls back to 1 for %j",
    (raw) => {
      expect(parsePage(raw)).toBe(1)
    }
  )

  it("uses the first element of an array", () => {
    expect(parsePage(["3", "4"])).toBe(3)
  })

  it("falls back to 1 for an empty array", () => {
    expect(parsePage([])).toBe(1)
  })

  it("caps very large integers at MAX_PAGE", () => {
    expect(MAX_PAGE).toBe(10000)
    expect(parsePage("99999999999999999999")).toBe(MAX_PAGE)
  })

  it("keeps pages up to MAX_PAGE when totalPages is not given", () => {
    expect(parsePage("9999")).toBe(9999)
    expect(parsePage("99999")).toBe(MAX_PAGE)
  })

  it("caps at totalPages", () => {
    expect(parsePage("99", 11)).toBe(11)
    expect(parsePage("5", 11)).toBe(5)
  })

  it("never goes below 1 with totalPages", () => {
    expect(parsePage("3", 0)).toBe(1)
    expect(parsePage("0", 11)).toBe(1)
  })
})

describe("getTotalPages", () => {
  it.each([
    [0, 0],
    [-5, 0],
    [NaN, 0],
    [1, 1],
    [12, 1],
    [13, 2],
    [100, 9],
    [101, 9],
    [130, 11],
    [132, 11],
    [133, 12],
  ])("count %d -> %d pages", (count, expected) => {
    expect(getTotalPages(count)).toBe(expected)
  })

  it("supports a custom limit", () => {
    expect(getTotalPages(10, 5)).toBe(2)
  })

  it("returns 0 for a non-positive limit", () => {
    expect(getTotalPages(10, 0)).toBe(0)
  })
})
