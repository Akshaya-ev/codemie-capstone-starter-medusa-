import { test, expect, Page } from "@playwright/test"

const COUNTRY = process.env.E2E_COUNTRY_CODE ?? "us"
const SHIRT_COUNT = Number(process.env.E2E_SHIRT_COUNT ?? 25)
const PAGE_SIZE = 12

// The dev server compiles slowly on first hit.
test.describe.configure({ timeout: 300_000 })

const searchUrl = (query: string) => `/${COUNTRY}/search?${query}`

const LIST = '[data-testid="search-results-list"]'
const NO_RESULTS = '[data-testid="search-no-results"]'
const ERROR = '[data-testid="search-error"]'

async function results(page: Page): Promise<string[]> {
  await page.locator(`${LIST}, ${NO_RESULTS}, ${ERROR}`).first().waitFor()
  const hrefs = await page
    .locator(`${LIST} a[href*="/products/"]`)
    .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""))
  return Array.from(new Set(hrefs))
}

function expectedOnPage(p: number) {
  const remaining = SHIRT_COUNT - (p - 1) * PAGE_SIZE
  return Math.max(0, Math.min(PAGE_SIZE, remaining))
}

test.describe("product search", () => {
  test("typing a term and pressing Enter shows the results", async ({
    page,
  }) => {
    await page.goto(`/${COUNTRY}/store`, { waitUntil: "domcontentloaded" })
    const input = page.locator('[data-testid="nav-search-input"]')
    await input.fill("shirt")
    await input.press("Enter")

    await expect(page).toHaveURL(new RegExp(`/${COUNTRY}/search\\?q=shirt$`))
    await results(page)
    await expect(page.locator('[data-testid="search-page-title"]')).toContainText(
      "shirt"
    )
    await expect(
      page.locator('[data-testid="search-result-count"]')
    ).toHaveText(String(SHIRT_COUNT))
  })

  test("paging returns distinct results on every page", async ({ page }) => {
    const seen: string[] = []
    const totalPages = Math.ceil(SHIRT_COUNT / PAGE_SIZE)

    for (let p = 1; p <= Math.min(totalPages, 3); p++) {
      await page.goto(searchUrl(`q=shirt&page=${p}`), {
        waitUntil: "domcontentloaded",
      })
      const hrefs = await results(page)
      expect(hrefs, `page ${p}`).toHaveLength(expectedOnPage(p))
      seen.push(...hrefs)
    }

    expect(new Set(seen).size).toBe(seen.length)
  })

  test("a term with no matches shows the no-results state", async ({
    page,
  }) => {
    await page.goto(searchUrl("q=zzzzqq"), { waitUntil: "domcontentloaded" })
    await results(page)
    await expect(page.locator(NO_RESULTS)).toBeVisible()
    await expect(
      page.locator('[data-testid="search-no-results-link"]')
    ).toBeVisible()
    await expect(page.locator(LIST)).toHaveCount(0)
  })

  for (const term of ['a&b "x" [script]', "<script>alert(1)</script>"]) {
    test(`special characters are shown as text: ${term}`, async ({ page }) => {
      await page.goto(searchUrl(new URLSearchParams({ q: term }).toString()), {
        waitUntil: "domcontentloaded",
      })
      await results(page)
      await expect(page.locator(ERROR)).toHaveCount(0)
      // The term is shown as text, in the title (when there are results) or in
      // the no-results message. Either way no element is injected.
      const shown = page.locator(
        '[data-testid="search-page-title"], [data-testid="search-no-results"]'
      )
      await expect(shown).toContainText(term)
      await expect(
        page.locator('[data-testid="search-container"] script')
      ).toHaveCount(0)
    })
  }

  test("a blank query does not navigate or request the search page", async ({
    page,
  }) => {
    const requests: string[] = []
    await page.goto(`/${COUNTRY}/store`, { waitUntil: "domcontentloaded" })
    page.on("request", (req) => requests.push(req.url()))

    const input = page.locator('[data-testid="nav-search-input"]')
    const submit = page.locator('[data-testid="nav-search-submit"]')

    await submit.click()
    await expect(page).toHaveURL(/\/store$/)

    await input.fill("   ")
    await submit.click()
    await expect(page).toHaveURL(/\/store$/)

    await page.waitForTimeout(500)
    expect(requests.filter((u) => u.includes("/search"))).toEqual([])
  })

  test("a 150-character query is cut to 100 characters", async ({ page }) => {
    await page.goto(`/${COUNTRY}/store`, { waitUntil: "domcontentloaded" })
    const input = page.locator('[data-testid="nav-search-input"]')
    await input.fill("a".repeat(150))
    await input.press("Enter")

    await page.waitForURL(/\/search\?/)
    const q = new URL(page.url()).searchParams.get("q")
    expect(q).toHaveLength(100)

    await results(page)
    await expect(page.locator(ERROR)).toHaveCount(0)
  })

  test("opening ?q=shirt&page=2 directly, paging and going back", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL: baseURL })
    const page = await context.newPage()

    await page.goto(searchUrl("q=shirt&page=2"), {
      waitUntil: "domcontentloaded",
    })
    expect(await results(page)).toHaveLength(expectedOnPage(2))
    await expect(
      page.locator('[data-testid="search-result-count"]')
    ).toHaveText(String(SHIRT_COUNT))

    await page
      .locator('[data-testid="product-pagination"] button', {
        hasText: /^3$/,
      })
      .click()
    await expect(page).toHaveURL(/[?&]page=3(&|$)/)
    await expect
      .poll(async () => (await results(page)).length)
      .toBe(expectedOnPage(3))

    await page.goBack()
    await expect(page).toHaveURL(/[?&]page=2(&|$)/)
    expect(page.url()).toContain("q=shirt")
    await expect
      .poll(async () => (await results(page)).length)
      .toBe(expectedOnPage(2))

    await context.close()
  })

  test("a page past the end shows the last page", async ({ page }) => {
    const lastPage = Math.ceil(SHIRT_COUNT / PAGE_SIZE)
    await page.goto(searchUrl("q=shirt&page=99"), {
      waitUntil: "domcontentloaded",
    })
    expect(await results(page)).toHaveLength(expectedOnPage(lastPage))
    await expect(
      page
        .locator('[data-testid="product-pagination"] button', {
          hasText: new RegExp(`^${lastPage}$`),
        })
        .first()
    ).toBeDisabled()
  })

  test("the search box is visible at two viewports on key pages", async ({
    page,
  }) => {
    await page.goto(`/${COUNTRY}/store`, { waitUntil: "domcontentloaded" })
    await page.locator('[data-testid="products-list"]').waitFor()
    const productHref = await page
      .locator('[data-testid="products-list"] a[href*="/products/"]')
      .first()
      .getAttribute("href")

    const paths = [
      `/${COUNTRY}`,
      `/${COUNTRY}/store`,
      productHref ?? `/${COUNTRY}/store`,
      `/${COUNTRY}/cart`,
    ]

    for (const size of [
      { width: 360, height: 800 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(size)
      for (const path of paths) {
        await page.goto(path, { waitUntil: "domcontentloaded" })
        const input = page.locator('[data-testid="nav-search-input"]')
        await expect(input, `${path} @${size.width}`).toBeVisible()
        const box = await input.boundingBox()
        expect(box).not.toBeNull()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(size.width)
      }
    }
  })

  test("the search box is reachable and submits with Enter", async ({
    page,
  }) => {
    await page.goto(`/${COUNTRY}/store`, { waitUntil: "domcontentloaded" })
    const input = page.locator('[data-testid="nav-search-input"]')
    await input.focus()
    await expect(input).toBeFocused()
    await page.keyboard.type("shirt")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/\/search\?q=shirt$/)
  })
})
