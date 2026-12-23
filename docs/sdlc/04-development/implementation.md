# Implementation: Product Discovery and Catalogue Improvements (EPMCDMETST-82599)

Phase: Development. Status: **PR 1 (EPMCDMETST-82499, test tooling) is implemented in the working tree and awaiting the Development HITL gate.** PRs 2 to 5 have not been started.
Repository: `Akshaya-ev/codemie-capstone-starter-medusa-` (the fork, never upstream Medusa).
Branch: `chore/EPMCDMETST-82499-test-tooling`, based on `main` at `9818886`. Nothing is committed or pushed.

Related files in this folder: `code-change-log.md` (file-by-file changes and evidence) and `unit-test-summary.md` (tests and results).

## 1. Scope

Approved scope: Epic EPMCDMETST-82599, enhancements E1 (Product Search) and E2 (Catalogue Sorting and Pagination). The Planning and Design (Revision 2) phases are approved. Architecture is unchanged: Next.js 15 App Router, React 19, TypeScript and Medusa v2.

Authorized for implementation so far: **PR 1 only**.

## 2. Implementation design summary (PR 1)

| Aspect | Detail |
|---|---|
| Components impacted | None. No component, route or data function changes. |
| Files created | `vitest.config.mts`, `vitest.setup.ts`, `vitest.server-only-stub.ts`, `playwright.config.ts`, `src/lib/util/__tests__/tooling-smoke.test.tsx` |
| Files updated | `package.json` (two scripts and 8 devDependencies), `yarn.lock` |
| New dependencies | `vitest`, `vite`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/jest-dom`, `@playwright/test` (all devDependencies) |
| Integration points | Aliases `@lib/*` and `@modules/*` copied from `tsconfig.json`. Playwright targets the storefront at `http://localhost:8000` and expects a running Medusa backend. |
| Justification for new files | The repository had no test runner or `test` script. Jira 82499 asks for the minimum tooling needed for this Epic's tests, with Vitest and Playwright as the defaults. |

### Requirement mapping

| Requirement | Implementation |
|---|---|
| Add a unit and component runner with `@lib/*` and `@modules/*` aliases (82499) | Vitest with jsdom and Testing Library. `vitest.config.mts` sets `@lib` and `@modules`. |
| Add `@playwright/test`, `playwright.config.ts` with baseURL `http://localhost:8000`, and `test` and `test:e2e` scripts (82499) | Done as specified. |
| Do not turn on `ignoreBuildErrors` or lint gates (82499) | Not touched. `next.config.js` and `tsconfig.json` are unchanged. |
| Playwright E2E testing (Capstone requirement) | The runner and config exist. No E2E specs yet (PR 4). |
| Mock Medusa backend calls where appropriate | Not needed in PR 1. Planned for PRs 2 to 4. |

### Deviation from the approved Jira text

The Vitest config is `vitest.config.mts`, not `vitest.config.ts` as written in Jira 82499 and the Low-Level Design (3.8). With the `.ts` name, `tsc --noEmit` reported a new error (20 against the baseline of 19). The reviewer approved the rename at the Development gate. Details are in `code-change-log.md`, section 2, and the PR description draft.

## 3. Backend and environment used

| Item | Value |
|---|---|
| Medusa backend | Official `medusa-starter-default`, Medusa 2.18.0, running locally on port 9001. It is in a separate folder from the storefront and is not part of this repository. |
| Database | PostgreSQL 16.14 in an isolated cluster on port 5433 (127.0.0.1 only). |
| Data | 130 published products (4 from the official seed plus 126 sample products), one region (Europe, eur, countries dk, fr, de, it, es, se, gb) and one publishable API key. |
| Storefront | `.env.local` (git-ignored) points `MEDUSA_BACKEND_URL` at `http://127.0.0.1:9001`, with default region `de`. The key is not recorded here. |
| Node | v26.12.0. No approved Node version exists yet (R8, OQ-H). |
| Package manager | Yarn 4.12.0, the repository's bundled release. |
| Port 9000 | Occupied by an IT-managed tunnel on this machine, which is why the backend uses 9001. |

Backend API results, taken from read-only checks against this backend (the 82498 gate checks). They have not been posted to Jira:

| Check | Result |
|---|---|
| `q` search | Case-insensitive and substring-based. `shirt` returned 25 of 130 products. It also matches descriptions, variant titles and SKUs. A blank `q` returns all products. `%` and `_` behave as SQL wildcards. A NUL byte returns HTTP 500. |
| `count` | Accurate for every `limit` and `offset` tried. |
| Pagination | Walking all pages at `limit=12` gave 11 pages, 130 distinct products and no duplicates, for five orderings. |
| `created_at` direction | `order=created_at` is oldest first (and is the default order). `order=-created_at` is newest first. |
| Price ordering | Not supported. Price fields return HTTP 500, and `variants.prices.amount` is accepted but does not sort by price. Price sorting therefore stays client-side. |
| Locale header | `x-medusa-locale` is accepted and has no visible effect. |
| Invalid input | `offset=-1`, `limit=-1`, an unknown `order` field and `q=%00` return HTTP 500. A duplicate `q` or an unknown parameter returns HTTP 400. |

## 4. Baseline observations on the unmodified storefront

These come from a first look at the unmodified storefront against the 130-product backend. They are consistent with the defects the approved design targets, and no code was changed.

- Walking `/de/store?page=1` to `page=10` reached only 100 distinct products of 130, and the newest product was not reachable.
- Page 1 of "Latest Arrivals" started with `capstone-item-096`, not the newest products.
- A page number past the end returned HTTP 200 with no products.

## 5. Execution evidence (Claude Code CLI)

Claude Code CLI was run through CodeMie (`codemie-claude -p ...`) from the repository root. Two runs were made:

1. A read-only trial with `--allowedTools Read`. It read `package.json` and answered correctly. `git status` was unchanged afterwards.
2. The tooling run with `--allowedTools Read Write Edit --permission-mode acceptEdits`, using an instruction file. It created the config files and the smoke test and edited `package.json`. I read every file back and compared it with the instruction.

I ran these steps directly, without Claude Code: the dependency install, the rename to `.mts`, and all verification commands. The full list is in `code-change-log.md`, section 5.

## 6. Results

| Check | Baseline (before) | After PR 1 |
|---|---|---|
| `tsc --noEmit` | 19 errors | 19 errors, identical set |
| `yarn build` | Exit 0 | Exit 0 |
| `yarn test` | No script existed | 2 of 2 passed |

## 7. Risks and assumptions

- R1 to R11 are carried forward from the Epic. PR 1 changes none of the behaviours they describe.
- **R7:** the build gates stay off, so a passing build proves little. The `tsc` comparison is the real check.
- **R8 and OQ-H:** the tooling ran on Node v26.12.0. Vitest 5.1.2 and jsdom 31.3.0 declare support for Node 26. An approved Node version is still undecided.
- **A3 (Vitest and Testing Library) and A4 (Playwright against a real local backend):** applied as the defaults. Neither was formally approved before PR 1 started. Please confirm them at the gate.
- **Browser for E2E:** the installed Edge via `PW_CHANNEL=msedge`, with no download, as the reviewer decided.
- `yarn.lock` grew by 1143 lines, all new descriptors. Existing resolved versions did not change.
- Yarn reported peer dependency warnings, including that the pinned `@types/node@17.0.21` does not satisfy what `vite` requests. This is outside PR 1.
- The Vite config warning about `__dirname` is open. See `code-change-log.md`, section 4.
- The storefront dev server on port 8000 was restarted after the verification runs and is currently running.

## 8. What comes next (not started, needs separate authorization)

| PR | Content | Gate |
|---|---|---|
| PR 2 | Pagination: seed script, one backend page per request, `parsePage` and a shared page-size constant, tests (82056, 82052, 82053, 82055) | The backend checks above support it. A seed script in the repository is still to be written (82056). |
| PR 3 | Sorting: page reset, `normalizeSort`, price-sort strategy, unpriced products last, tests (82061, 82059, 82600, 82057) | Needs the price-sort decision (OQ-L). The backend does not sort by price. |
| PR 4 | Search: `normalizeQuery`, `/search` route, search box in the nav, tests (82049, 82048, 82047, 82050, 82051) | Needs the decision on `%` and `_` wildcards and on A4/OQ-F for the E2E test. |
| PR 5 | README (82058, 82060, 82054) | After PRs 2 to 4. |

Where the older plan and Confluence Design Revision 2 conflict, I follow Design Revision 2 (decisions D1 to D5), as proposed earlier. The reviewer has not contradicted that.

## 9. Not done

- No commit, push, pull request or merge.
- No Jira or Confluence change. Jira 82499 is still Open, and the 82498 backend results have not been posted.
- Plan items still open: the integration branch choice (Option A or B), assumptions A7 to A9, OQ-I, OQ-J, OQ-K, OQ-M, G-07 and G-08.

---

# PR 2: pagination (EPMCDMETST-82045: 82056, 82052, 82053, 82055)

Branch: `feat/EPMCDMETST-82045-pagination`, stacked on `chore/EPMCDMETST-82499-test-tooling` (PR 1, `db48ab8`). Uncommitted at the time of writing; the commit is recorded in `code-change-log.md`.

## What changed

| Area | Change |
|---|---|
| `src/lib/util/pagination.ts` (new) | `PRODUCT_LIMIT = 12`, `MAX_PAGE = 10_000`, `PRICE_SORT_CHUNK = 100`, `parsePage` (strict, never throws) and `getTotalPages`. These live in `src/lib/util` because `products.ts` is a `"use server"` file that may export only async functions. |
| `src/lib/data/products.ts` | `listProductsWithSort` now defaults `page` to 1 (was 0). For `created_at` it makes **one** backend request per page with `order=-created_at`, `limit=12` and `offset=(page-1)*12`, and returns the backend `count` and a page-number `nextPage`. Price sorts keep an **interim** path (first 100 products sorted in memory, then sliced) with the page-default fix, to be replaced in PR 3. `listProducts` is unchanged. |
| `paginated-products.tsx` | Uses the shared `PRODUCT_LIMIT` (both literals removed). If `count > 0` and the page is past the last, it refetches the last page once and passes that page to `Pagination`. The existing `order = "created_at"` block is left in place for PR 3 (the data layer now overrides it). |
| store, categories and collections templates | `parseInt(page)` replaced by `parsePage(page)`. Nothing else changed in them. |
| `scripts/seed-products.mjs` (new) | Seeds 130 sample products through the Admin API. Credentials only from environment variables. `--dry-run` and `--limit=N`. Idempotent (skips existing handles). |

Design source: LLD 3.3, 3.4 (interim state) and 3.6; plan tasks #3 to #6.

## Evidence from the live backend

| Check | Before (unmodified storefront, S7) | After |
|---|---|---|
| Distinct products reachable by paging `/de/store` | 100 of 130 | **130 of 130** (E2E "walking every page yields every product exactly once") |
| Page past the end | HTTP 200, empty list | Shows the last page, last page button disabled (E2E) |
| Invalid `page` values (`abc`, `0`, `-3`, `1.5`, `12abc`, empty) | Not tested | Show page 1, same products as the plain URL (E2E) |
| Latest Arrivals direction | Page 1 started with `capstone-item-096` (oldest end) | The data layer sends `order=-created_at` (unit test). **Not re-checked in the browser.** |

## Deviations and decisions to confirm

1. **Stacked base.** PR 2 is based on PR 1's branch. PR 1 is not merged, so a PR against the integration branch would also show PR 1's commit. The PR targets `chore/EPMCDMETST-82499-test-tooling`; retarget it to the integration branch after PR 1 merges.
2. **Size.** About 1026 lines added excluding docs and `yarn.lock`, 12 files. The plan's 400-line guide is exceeded, mostly by tests (`products.test.ts` 240, `seed-products.mjs` 255, the paginated-products test 137, the E2E spec 109). The plan allows splitting the tests into a follow-up PR; not done, pending a decision.
3. **`parsePage("99999")` returns 10000** (the `MAX_PAGE` cap) when `totalPages` is not given. The instruction I gave the code generator contradicted itself on this; the cap won, and the test asserts it.
4. **The seed script was NOT run against the backend.** Only `--dry-run` and the argument and credential checks ran. Running it for real on this backend would add 130 more products (`Seed ...`) to the 130 that already exist, which would change the counts the E2E spec expects. The E2E run used the existing 126 `Capstone ...` sample products plus the 4 official ones.
5. **Category and collection paging is not covered by a passing test.** Those two E2E tests are skipped. In this backend each category holds 1 product and there are no collections, so a second page cannot exist (82045 criterion, still unverifiable here). The seed script creates a category and a collection of 130 products, which would fix that once it is run.
6. **`next build` was not re-run for PR 2.**
7. **E2E country code:** the spec defaults to `us`; this backend has no `us` region, so the run used `E2E_COUNTRY_CODE=de`.

---

# PR 3: sorting (EPMCDMETST-82044: 82061, 82059, 82600, 82057)

Branch: `feat/EPMCDMETST-82044-sorting`, stacked on `feat/EPMCDMETST-82045-pagination` (PR 2, `013fe25`), which is stacked on PR 1.

## What changed

| Area | Change |
|---|---|
| `src/lib/util/sort-products.ts` (rewritten) | Adds `SORT_OPTIONS`, `isSortOption`, `normalizeSort` and `getMinPrice`. `sortProducts` now returns a new array and never mutates its input. Products with no price, or no variants, always sort last in both price directions. Ties break on newest first, then id ascending. There is no `NaN` path, and a price of 0 counts as a price. |
| `src/lib/data/products.ts` | `listProductsWithSort` normalises the sort (unknown or missing becomes `created_at`). Price sorts (strategy B, because the backend cannot order by price) fetch up to `PRICE_SORT_FETCH_CAP` = 500 products in chunks of 100 (chunks 2 to n in one `Promise.all`), sort in memory and slice the page. `order` is never sent to the backend for price sorts. |
| `src/lib/util/pagination.ts` | Adds `PRICE_SORT_FETCH_CAP = 500` (assumption A6). |
| `paginated-products.tsx` | The `order = "created_at"` block now sets `"-created_at"` (decision D5: replaced, not deleted). |
| store, categories and collections templates | `sortBy` is normalised with `normalizeSort`, so an unknown value falls back to `created_at`. The store and collections templates gain `data-testid="sort-by-container"`. |
| `refinement-list/index.tsx` | Changing the sort removes the `page` parameter (82061). Other parameters such as `q` are kept. |

Design source: LLD 3.4 (final), 3.6 and 3.8; plan tasks #7 to #10.

## Evidence from the live backend

| Check | Result |
|---|---|
| Price sorts reach every product | Walking all 11 pages with `sortBy=price_asc` and `price_desc` gave all 130 distinct products (E2E). Before PR 3 the interim path reached 100. |
| Order | Priced products are non-decreasing (asc) and non-increasing (desc) across pages, and no priced product follows an unpriced one (E2E). |
| Latest Arrivals | Page 1 of the default sort has the same 12 handles, in order, as the backend's `order=-created_at` (E2E, run with the backend URL and key from the environment). Page 1 used to start at the oldest end of the first 100. |
| Unknown sort | `?sortBy=foo` and `?sortBy=` show the same products as the default page, and "Latest Arrivals" is the active label (E2E). |
| Sort change resets the page | From `?page=3`, choosing a sort lands on a URL without `page=` (E2E and unit test). |

## Decisions and deviations to confirm

1. **Price-sort strategy B with a 500-product cap.** Beyond 500 products, price-sorted listings only consider the first 500. `count` still shows the backend total, so the last pages of a very large catalogue would be empty. This is assumption A6 and is meant to be documented in the README (82060). Nothing was measured for the time a 500-product fetch takes.
2. **Stacked base** (see PR 2). PR 3 targets PR 2's branch, and should be retargeted when PR 2 merges.
3. **`listProductsWithSort` still takes `sortBy?: SortOptions`** and casts unknown values in tests. Callers pass already-normalised values.
4. **The count-0 branch** also covers a missing region, because `listProducts` returns count 0 there.

---

# PR 4: product search (EPMCDMETST-82046: 82049, 82048, 82047, 82050, 82051)

Branch: `feat/EPMCDMETST-82046-product-search`, stacked on `feat/EPMCDMETST-82044-sorting` (PR 3, `ace3363`), which is stacked on PR 2 and PR 1.

## What changed

| Area | Change |
|---|---|
| `src/lib/util/search.ts` (new) | `SEARCH_QUERY_MAX_LENGTH = 100` and `normalizeQuery`. Arrays use their first element, non-strings give `""`, whitespace runs collapse to one space, the result is truncated to 100 code points (a surrogate pair is never split) and trimmed. It never escapes or strips `%` or `_`. |
| `src/lib/data/products.ts` | `listProducts` gains an optional `cacheMode` (`"force-cache"` by default, or `"no-store"`). Every existing caller keeps the old behaviour. `listProductsWithSort` is untouched. |
| `src/modules/layout/components/search-box/index.tsx` (new, client) | A `role="search"` form with a screen-reader label, a `type="search"` input from `@medusajs/ui` and a submit button with the `MagnifyingGlass` icon. A blank query, or a missing country code, does nothing: no navigation and no request. Otherwise it pushes `/{countryCode}/search?q=...`, built with `URLSearchParams`. |
| `src/modules/layout/templates/nav/index.tsx` | Adds a search row under the header. The nav stays a server component. |
| `src/modules/search/templates/` (new) | `search-results-view.tsx` is a pure view with populated, empty and error states. `search-results.tsx` is an async server component. `index.tsx` shows a prompt when the query is blank (nothing is fetched) and otherwise wraps the results in `Suspense` with a skeleton. |
| `src/app/[countryCode]/(main)/search/page.tsx` (new) | The route. `generateMetadata` sets `robots: { index: false, follow: true }`. |

`paginated-products.tsx` and the `Pagination` component are not changed (decision D1b: search uses separate components). Results use the backend's default order and have no sort control (assumption A8).

How `search-results.tsx` behaves:
- A missing region calls `notFound()`, outside the `try` block, so its thrown signal is not swallowed.
- The product request uses `cacheMode: "no-store"`.
- If the page is past the last page, it refetches the last page once.
- Any failure shows the error state and logs only `{ qLength }`, never the query text.

Design source: LLD 3.1, 3.2, 3.4 (`cacheMode`), 3.5, 3.7 and 3.8; plan tasks #11 to #15.

## Evidence from the live backend and the browser

| Check | Result |
|---|---|
| `GET /de/search?q=shirt` | HTTP 200, 25 results in the count, 12 product links, no error state (curl against the dev server). |
| Search box on every checked page | Visible and inside the viewport at 360 and 1280 pixels wide on the home page, the store, a product page and the cart (E2E). |
| Paging | Pages of 12, 12 and 1 for `shirt`, all distinct. Opening `?q=shirt&page=2` directly works, a click on page 3 works, and Back returns to page 2 (E2E). |
| Past the end | `?q=shirt&page=99` shows the last page (E2E). |
| No match | `zzzzqq` shows the no-results state with a link back to the catalogue (E2E). |
| Special characters | `a&b "x" [script]` and `<script>alert(1)</script>` are shown as text. No script element appears inside the page container (E2E). |
| Blank query | An empty input, and an input of only spaces, do not change the URL and make no request to the search route (E2E). |
| Long query | A 150-character query is cut to 100 characters (E2E). |
| Dev server log | The log shows `Cache skipped reason: (cache: no-store)` lines. They are informational. It has no warning or error about `no-store` combined with the cache tags, which the design flagged as a risk, and no `Search request failed` line. |

## Decisions and deviations to confirm

1. **Search E2E (82051) was on hold in Jira until OQ-F.** It is built on assumption A4 (Playwright against a real local backend), which has not been formally approved. It was written because you asked for all remaining PRs. Please confirm A4.
2. **Stacked base.** PR 4 targets PR 3's branch, and should be retargeted when PR 1 to PR 3 merge.
3. **`%` and `_` in the query are not escaped.** The backend treats them as SQL wildcards (S6 check). This is a documented limitation of the design, and was not tested in the browser. The README (PR 5) should say so.
4. **The search box is not pre-filled from the URL.** After a search, the input in the nav is empty. This avoids a `Suspense` requirement around `useSearchParams`, but it is a small usability gap.
5. **The error state for a backend failure is covered by unit tests only.** A NUL byte in `q` makes the backend return HTTP 500, but I did not drive that case through the browser.
6. **Search results reuse the existing `Pagination` component**, so its known keyboard and ARIA limitation (D2) applies to them as well. The E2E tests click the controls.
7. **The checkout pages were not checked** for the search box.
8. **`next build` was not run for this PR.**

---

# PR 5: README (EPMCDMETST-82058, 82060, 82054 and the 82498 results)

Branch: `docs/EPMCDMETST-82599-readme`, stacked on `feat/EPMCDMETST-82046-product-search` (PR 4, `f447d7c`). Documentation only: `README.md` gains one section, with 131 lines added and none changed or removed. No source, test or configuration file is touched.

| Jira | Content in the README |
|---|---|
| 82058 | Backend prerequisites (`MEDUSA_BACKEND_URL`, the publishable key and that `pk_test` is a placeholder, the default region), page size 12, invalid page gives page 1, a page past the end gives the last page, how to run the seed script, tested versions. |
| 82060 | The three sort options, the unknown-sort fallback, how price sorting works and its 500-product limit, unpriced products last, the backend version it was verified on. |
| 82054 | The search route and the 100-character limit, the test commands, the environment variable names used by the end-to-end tests (names only, no values). |
| 82498 | The five backend checks as a results table, with the backend and Node versions. The README is where 82498 says to record them. |

Wording I chose and you should check:
- The README says the seed script `scripts/seed-products.mjs` has **not been run against a backend**, only its dry run and argument checks. The 130 products used for testing were loaded by a separate script that is not in this repository.
- The README says it is not established whether the backend searches product handles. My only check used a hyphenated fragment, so the hyphen may explain the empty result.
- Price-sorted listings are limited to 500 products, and the time a 500-product fetch takes was not measured.
- No approved Node version exists. The README records only the version used (v26.12.0).
- Jira 82498 asks for the backend at port 9000. The results in the README were taken on port 9001, because port 9000 was occupied on the test machine. The README says so.

The 82498 results are read-only checks that I ran once, in one session, against Medusa 2.18.0. They are not re-run for this PR.
