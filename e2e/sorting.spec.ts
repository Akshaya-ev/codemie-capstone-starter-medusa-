import { test, expect, Page } from "@playwright/test"

const COUNTRY = process.env.E2E_COUNTRY_CODE ?? "us"
const EXPECTED_TOTAL = Number(process.env.E2E_EXPECTED_PRODUCTS ?? 130)
const PAGE_SIZE = 12
const TOTAL_PAGES = Math.ceil(EXPECTED_TOTAL / PAGE_SIZE)

// Price sorts walk every page and the dev server compiles slowly on first hit.
test.describe.configure({ timeout: 300_000 })

type Card = { handle: string; price: number | null }

const storeUrl = (query = "") => `/${COUNTRY}/store${query}`

function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[^0-9.,]/g, "")
  if (!/[0-9]/.test(cleaned)) {
    return null
  }
  if (!cleaned.includes(".") && /,\d{2}$/.test(cleaned)) {
    return Number(cleaned.replace(",", "."))
  }
  const value = Number(cleaned.replace(/,/g, ""))
  return Number.isFinite(value) ? value : null
}

async function productCards(page: Page, url: string): Promise<Card[]> {
  await page.goto(url, { waitUntil: "domcontentloaded" })
  await page.locator('[data-testid="products-list"]').waitFor({
    state: "visible",
  })
  const raw = await page
    .locator('[data-testid="products-list"] li')
    .evaluateAll((items) =>
      items.map((li) => ({
        href: li.querySelector("a")?.getAttribute("href") ?? "",
        price: li.querySelector('[data-testid="price"]')?.textContent ?? null,
      }))
    )
  return raw.map((r) => ({
    handle: r.href,
    price: r.price === null ? null : parsePrice(r.price),
  }))
}

async function walk(page: Page, sort: string): Promise<Card[]> {
  const all: Card[] = []
  for (let p = 1; p <= TOTAL_PAGES; p++) {
    all.push(...(await productCards(page, storeUrl(`?page=${p}&sortBy=${sort}`))))
  }
  return all
}

function expectSorted(cards: Card[], direction: "asc" | "desc") {
  expect(new Set(cards.map((c) => c.handle)).size).toBe(EXPECTED_TOTAL)

  let previous: number | null = null
  let seenUnpriced = false
  for (const card of cards) {
    if (card.price === null) {
      seenUnpriced = true
      continue
    }
    expect(seenUnpriced, `${card.handle} is priced after an unpriced one`).toBe(
      false
    )
    if (previous !== null) {
      if (direction === "asc") {
        expect(card.price).toBeGreaterThanOrEqual(previous)
      } else {
        expect(card.price).toBeLessThanOrEqual(previous)
      }
    }
    previous = card.price
  }
}

test.describe("price sorting", () => {
  test("price_asc orders every product, unpriced last", async ({ page }) => {
    expectSorted(await walk(page, "price_asc"), "asc")
  })

  test("price_desc orders every product, unpriced last", async ({ page }) => {
    expectSorted(await walk(page, "price_desc"), "desc")
  })
})

test.describe("sort fallback and order", () => {
  test("unknown sortBy shows the default listing", async ({ page }) => {
    const defaultCards = await productCards(page, storeUrl())
    for (const value of ["foo", ""]) {
      const cards = await productCards(page, storeUrl(`?sortBy=${value}`))
      expect(cards.map((c) => c.handle), `sortBy=${value}`).toEqual(
        defaultCards.map((c) => c.handle)
      )
      await expect(
        page.locator('[data-testid="radio-label"][data-active="true"]')
      ).toHaveText("Latest Arrivals")
    }
  })

  test("Latest Arrivals is newest first", async ({ page, request }) => {
    test.skip(
      !process.env.E2E_BACKEND_URL || !process.env.E2E_PUBLISHABLE_KEY,
      "set E2E_BACKEND_URL and E2E_PUBLISHABLE_KEY"
    )
    const response = await request.get(
      `${process.env.E2E_BACKEND_URL}/store/products?limit=${PAGE_SIZE}&order=-created_at&fields=handle`,
      {
        headers: {
          "x-publishable-api-key": process.env.E2E_PUBLISHABLE_KEY!,
        },
      }
    )
    expect(response.ok()).toBe(true)
    const body = (await response.json()) as { products: { handle: string }[] }

    const cards = await productCards(page, storeUrl())
    expect(cards.map((c) => c.handle.split("/").pop())).toEqual(
      body.products.map((p) => p.handle)
    )
  })
})

test.describe("sort control", () => {
  test("changing the sort from page 3 drops the page param", async ({
    page,
  }) => {
    await productCards(page, storeUrl("?page=3"))
    await page
      .locator('[data-testid="sort-by-container"]')
      .getByText("Price: Low -> High")
      .click()
    await page.waitForURL(/sortBy=price_asc/)
    expect(page.url()).toContain("sortBy=price_asc")
    expect(page.url()).not.toMatch(/[?&]page=/)
  })

  test("the sort control works on the last page", async ({ page }) => {
    await productCards(
      page,
      storeUrl(`?page=${TOTAL_PAGES}&sortBy=price_asc`)
    )
    await page
      .locator('[data-testid="sort-by-container"]')
      .getByText("Latest Arrivals")
      .click()
    await page.waitForURL(/sortBy=created_at/)
    expect(page.url()).toContain("sortBy=created_at")
    expect(page.url()).not.toMatch(/[?&]page=/)
  })
})
