import { test, expect, Page } from "@playwright/test"

const COUNTRY = process.env.E2E_COUNTRY_CODE ?? "us"
const EXPECTED_TOTAL = Number(process.env.E2E_EXPECTED_PRODUCTS ?? 130)
const PAGE_SIZE = 12
const TOTAL_PAGES = Math.ceil(EXPECTED_TOTAL / PAGE_SIZE)
const LAST_PAGE_COUNT = EXPECTED_TOTAL - (TOTAL_PAGES - 1) * PAGE_SIZE

// The dev server compiles slowly on first hit.
test.describe.configure({ timeout: 180_000 })

async function productHandles(page: Page, url: string): Promise<string[]> {
  await page.goto(url, { waitUntil: "domcontentloaded" })
  await page.locator('[data-testid="products-list"]').waitFor({
    state: "visible",
  })
  const hrefs = await page
    .locator('[data-testid="products-list"] a[href*="/products/"]')
    .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""))
  return Array.from(new Set(hrefs))
}

const storeUrl = (query = "") => `/${COUNTRY}/store${query}`

test.describe("store pagination", () => {
  test("page 1 shows a full page and the pagination", async ({ page }) => {
    const handles = await productHandles(page, storeUrl())
    expect(handles).toHaveLength(PAGE_SIZE)
    await expect(
      page.locator('[data-testid="product-pagination"]')
    ).toBeVisible()
  })

  test("the last page shows the remaining products", async ({ page }) => {
    const handles = await productHandles(page, storeUrl(`?page=${TOTAL_PAGES}`))
    expect(handles).toHaveLength(LAST_PAGE_COUNT)
  })

  test("a page beyond the last shows the last page", async ({ page }) => {
    const last = await productHandles(page, storeUrl(`?page=${TOTAL_PAGES}`))
    const beyond = await productHandles(page, storeUrl("?page=99"))
    expect(beyond).toEqual(last)
    await expect(
      page
        .locator('[data-testid="product-pagination"] button', {
          hasText: new RegExp(`^${TOTAL_PAGES}$`),
        })
        .first()
    ).toBeDisabled()
  })

  test("invalid page values show page 1", async ({ page }) => {
    const first = await productHandles(page, storeUrl())
    for (const value of ["abc", "0", "-3", "1.5", "12abc", ""]) {
      const handles = await productHandles(
        page,
        storeUrl(`?page=${encodeURIComponent(value)}`)
      )
      expect(handles, `page=${value}`).toEqual(first)
    }
  })

  test("walking every page yields every product exactly once", async ({
    page,
  }) => {
    const seen: string[] = []
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      seen.push(...(await productHandles(page, storeUrl(`?page=${p}`))))
    }
    expect(seen).toHaveLength(EXPECTED_TOTAL)
    expect(new Set(seen).size).toBe(EXPECTED_TOTAL)
  })

  test("clicking page 2 navigates to ?page=2", async ({ page }) => {
    await productHandles(page, storeUrl())
    await page
      .locator('[data-testid="product-pagination"] button', {
        hasText: /^2$/,
      })
      .click()
    await expect(page).toHaveURL(/[?&]page=2(&|$)/)
  })
})

test.describe("category and collection pagination", () => {
  test("category page 2 does not repeat page 1", async ({ page }) => {
    test.skip(
      !process.env.E2E_CATEGORY_HANDLE,
      "set E2E_CATEGORY_HANDLE (a category with more than 12 products)"
    )
    const base = `/${COUNTRY}/categories/${process.env.E2E_CATEGORY_HANDLE}`
    const first = await productHandles(page, base)
    const second = await productHandles(page, `${base}?page=2`)
    expect(second.length).toBeGreaterThan(0)
    expect(second.filter((h) => first.includes(h))).toEqual([])
  })

  test("collection page 2 does not repeat page 1", async ({ page }) => {
    test.skip(
      !process.env.E2E_COLLECTION_HANDLE,
      "set E2E_COLLECTION_HANDLE (a collection with more than 12 products)"
    )
    const base = `/${COUNTRY}/collections/${process.env.E2E_COLLECTION_HANDLE}`
    const first = await productHandles(page, base)
    const second = await productHandles(page, `${base}?page=2`)
    expect(second.length).toBeGreaterThan(0)
    expect(second.filter((h) => first.includes(h))).toEqual([])
  })
})
