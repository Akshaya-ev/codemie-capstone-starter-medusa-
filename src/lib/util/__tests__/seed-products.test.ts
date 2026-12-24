import { describe, expect, it } from "vitest"
import {
  buildSeedPlan,
  parseArgs,
  SEED_TOTAL,
} from "../../../../scripts/seed-products.mjs"

type SeedItem = {
  index: number
  title: string
  handle: string
  sku: string
  description: string
  price: number | null
  hasVariants: boolean
}

const plan = buildSeedPlan()
const products = plan.products as SeedItem[]

describe("buildSeedPlan", () => {
  it("has 130 products", () => {
    expect(SEED_TOTAL).toBe(130)
    expect(products).toHaveLength(130)
  })

  it("has unique handles", () => {
    expect(new Set(products.map((p) => p.handle)).size).toBe(130)
  })

  it("has exactly 25 shirt products and no other shirt mentions", () => {
    const shirts = products.filter((p) => /shirt/i.test(p.title))
    expect(shirts).toHaveLength(25)
    expect(shirts.every((p) => /shirt/i.test(p.handle))).toBe(true)
    expect(products.filter((p) => /shirt/i.test(p.handle))).toHaveLength(25)
    expect(products.some((p) => /shirt/i.test(p.description))).toBe(false)
    expect(products.some((p) => /shirt/i.test(p.sku))).toBe(false)
  })

  it("has 3 variants without a price", () => {
    const unpriced = products.filter((p) => p.hasVariants && p.price === null)
    expect(unpriced.map((p) => p.index)).toEqual([11, 22, 33])
  })

  it("has 2 products without variants", () => {
    const none = products.filter((p) => !p.hasVariants)
    expect(none.map((p) => p.index)).toEqual([44, 88])
  })

  it("has an equal-price group of 13 products at 25", () => {
    const group = products.filter((p) => p.index % 10 === 0 && p.price !== null)
    expect(group).toHaveLength(13)
    expect(group.every((p) => p.price === 25)).toBe(true)
  })

  it("has at least 50 distinct prices", () => {
    const prices = new Set(
      products.filter((p) => p.price !== null).map((p) => p.price)
    )
    expect(prices.size).toBeGreaterThanOrEqual(50)
  })

  it("pads titles, handles and skus to three digits", () => {
    expect(products[0].title).toMatch(/ 001$/)
    expect(products[0].sku).toBe("SEED-001")
    expect(products[129].title).toBe("Seed Item 130")
    expect(products[2].title).toBe("Seed Shirt 003")
    expect(products[2].handle).toBe("seed-shirt-003")
  })

  it("defines the category and collection", () => {
    expect(plan.category.handle).toBe("seed-catalogue")
    expect(plan.collection.handle).toBe("seed-collection")
  })
})

describe("parseArgs", () => {
  it("defaults", () => {
    expect(parseArgs([])).toEqual({ dryRun: false, limit: 130 })
  })

  it("reads --dry-run", () => {
    expect(parseArgs(["--dry-run"])).toEqual({ dryRun: true, limit: 130 })
  })

  it("reads --limit and caps it at the total", () => {
    expect(parseArgs(["--limit=3"]).limit).toBe(3)
    expect(parseArgs(["--limit=500"]).limit).toBe(130)
  })

  it("rejects invalid limits", () => {
    expect(() => parseArgs(["--limit=0"])).toThrow()
    expect(() => parseArgs(["--limit=abc"])).toThrow()
  })
})
