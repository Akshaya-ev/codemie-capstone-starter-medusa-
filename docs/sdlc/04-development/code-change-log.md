# Code change log: Product Discovery and Catalogue Improvements (EPMCDMETST-82599)

Phase: Development. Scope of this log: PR 1 only (Jira EPMCDMETST-82499, test tooling).
Branch: `chore/EPMCDMETST-82499-test-tooling`, based on `main` at `9818886`.
Status: committed as `db48ab8` and open as PR #1. Sections 1 to 8 describe PR 1 only; PRs 2 to 5 have their own sections below.
Date of the runs recorded here: 2026-12-23.

In PR 1, no `src/` file other than one new test has been touched.

## 1. Files

| File | Change | Notes |
|---|---|---|
| `package.json` | Modified | Two scripts added (`test`, `test:e2e`) and 8 devDependencies added. Nothing else changed. |
| `yarn.lock` | Modified | 121 new descriptors. All 993 existing descriptors keep the same resolved version, and none were removed. |
| `vitest.config.mts` | Added | See section 2 for the extension. |
| `vitest.setup.ts` | Added | Loads `@testing-library/jest-dom/vitest` and runs `cleanup()` after each test. |
| `vitest.server-only-stub.ts` | Added | Empty module used instead of the `server-only` package in unit tests. |
| `playwright.config.ts` | Added | `baseURL` `http://localhost:8000`, one worker, no `webServer` block. A `PW_CHANNEL` environment variable selects an installed browser. |
| `src/lib/util/__tests__/tooling-smoke.test.tsx` | Added | Two smoke tests. See `unit-test-summary.md`. |

### 1.1 `package.json` details

Scripts added: `"test": "vitest run"` and `"test:e2e": "playwright test"`.

devDependencies added (as written by Yarn):

| Package | Range |
|---|---|
| `vitest` | `^5.1.2` |
| `vite` | `^8.4.5` |
| `@vitejs/plugin-react` | `^6.4.0` |
| `jsdom` | `^31.3.0` |
| `@testing-library/react` | `^16.3.3` |
| `@testing-library/dom` | `^10.4.2` |
| `@testing-library/jest-dom` | `^8.0.0` |
| `@playwright/test` | `^1.66.1` |

`@testing-library/user-event` was not added. It was not needed for PR 1.

## 2. Why the file is `vitest.config.mts` and not `vitest.config.ts`

Jira 82499 and the Low-Level Design (section 3.8) name the file `vitest.config.ts`. It was created with that name first, and it added a type error:

```
vitest.config.ts(2,19): error TS2307: Cannot find module '@vitejs/plugin-react' or its corresponding type declarations.
```

- `tsc --noEmit` went from 19 errors (baseline) to 20.
- `tsconfig.json` has `"moduleResolution": "node"` and `"include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ...]`. The probable cause is that `moduleResolution: node` cannot see how the ESM-only `@vitejs/plugin-react` declares its types. That is a diagnosis, not something I proved.
- Options were put to the reviewer, who chose Option A: rename the file to `.mts`. The `**/*.ts` include does not match `.mts`, so `tsc` no longer checks the file.
- After the rename, `tsc --noEmit` returns **19 errors, identical to the baseline** (no new errors, none gone).
- `tsconfig.json` was not changed. No build gate was changed.
- Consequence: the file name differs from Jira 82499 and LLD 3.8. The PR description records this.
- Side effect: `vitest.config.mts` is no longer type-checked by `tsc`. Vitest itself still loads it.

## 3. Verification results (after the rename)

| Check | Command | Result |
|---|---|---|
| Type check | `node node_modules/typescript/bin/tsc --noEmit` | 19 errors. The set of error lines is identical to the baseline (0 new, 0 gone). |
| Unit tests | `yarn test` (`vitest run`) | 1 file, 2 tests, both passed, about 11.8 s on that run. |
| Build | `yarn build` (`next build`) | Compiled in 74 s, 733 static pages generated. |
| Vite warning check | read of the `yarn test` output | The earlier "ESM syntax in a file loaded as CommonJS" warning is **gone**. A different warning remains. See section 4. |
| Storefront dev server | `yarn dev` | Restarted on port 8000: "Ready in 8s", with `.env.local` loaded. `/de` and `/de/store` returned HTTP 200, and `/de/store` showed 12 products. |

Baseline numbers, recorded before any change on this branch: `tsc` 19 errors, `next build` completed (compiled in 103 s, 733 pages).

`next.config.js` sets `ignoreBuildErrors: true` and `ignoreDuringBuilds: true`, so a passing build proves little (R7). The `tsc` comparison is the meaningful check.

## 4. Known remaining items in PR 1

1. **Vite warning, new text.** `yarn test` still prints a Vite notice about the config:
   `` `__dirname` (vitest.config.mts:9:28). Use `import.meta.dirname` instead ``.
   It is a warning for the planned future default `configLoader: 'native'`, and the tests pass. It can be removed by replacing `__dirname` with `import.meta.dirname` in `vitest.config.mts`, or silenced with `VITE_CONFIG_NATIVE_IGNORE_WARNING=true`. **Not changed**, pending the reviewer's decision.
2. **Yarn peer dependency warnings.** `yarn add` finished "Done with warnings". The warnings I can tie to the new packages: `@types/node` is pinned at `17.0.21` and does not satisfy what `vite` and other packages request (`^22.12.0 || >=24.0.0`), and `vite` 8.4.5 has non-overlapping ranges with `@medusajs/types`. The same output also warns about `eslint`, `react` and `react-dom` ranges. I did not compare these against the baseline, so I cannot say which of those were already present. The unit tests pass and `tsc` is unchanged. `@types/node` was not changed because it is outside the scope of PR 1.
3. **Playwright was not re-run after the rename.** It was verified earlier with a temporary spec (launch of the installed Edge via `PW_CHANNEL=msedge`, 1 passed). That spec was deleted. `playwright.config.ts` was not touched by the rename. No Playwright browsers were downloaded.
4. **`yarn test:e2e` through Yarn was not run.** Only `playwright test` was run directly. There are no E2E specs yet.
5. `vitest.config.mts` and the smoke test are the only tooling files that `tsc` may or may not cover: the smoke test is covered by `**/*.tsx` and produced no error.

## 5. How the changes were made (execution evidence)

| Step | Tool | Evidence |
|---|---|---|
| Read-only trial from the repository root | `codemie-claude -p ... --allowedTools Read` | Replied with the `package.json` name (`medusa-next`) and script keys. `git status` unchanged afterwards. |
| Dependency install | `node .yarn/releases/yarn-4.12.0.cjs add -D ...` (run directly, not through Claude) | "Done with warnings in 31s". |
| Config files, smoke test and scripts | `codemie-claude -p ... --allowedTools Read Write Edit --permission-mode acceptEdits`, working from an instruction file | Reported: 5 files created and `package.json` edited. Every file was read back and compared with the instruction. |
| Rename to `.mts` | `move vitest.config.ts vitest.config.mts` (run directly) | `git status` shows `vitest.config.mts` as untracked. |
| Verification | `tsc`, `yarn test`, `yarn build`, `yarn dev` run directly | Logs listed below. |

Both `codemie-claude` runs ended with `SessionEnd hook ... failed: Hook cancelled`. This is cosmetic: the session had already finished and the output was complete.

Log files from this phase are kept outside the repository and are not committed. Names: `pr1-tsc-baseline.log`, `pr1-build-baseline.log`, `pr1-yarn-add.log`, `pr1-claude-trial.log`, `pr1-claude-run.log`, `pr1-vitest.log`, `pr1-playwright.log`, `pr1-tsc-after.log` (20 errors, before the rename), `pr1b-tsc.log`, `pr1b-vitest.log`, `pr1b-build.log`, `pr1b-storefront.log`, `pr1-yarn.lock.before`, `pr1-package.json.before`.

## 6. Risks

| Risk | Status in PR 1 |
|---|---|
| R7 (build gates are off, so the build proves little) | Mitigated by comparing `tsc` errors. 19 before, 19 after, identical set. |
| R8 / OQ-H (Node version) | Local Node is v26.12.0. Vitest 5.1.2 declares `node ^22.12.0 || ^24.0.0 || >=26.0.0`, and jsdom 31.3.0 declares `^22.22.2 || ^24.15.0 || >=26.0.0`. Tests ran on v26.12.0. No approved Node version is defined yet. |
| R9 (no test tooling) | Addressed by this PR. |
| Large lock file change | 1143 added lines in `yarn.lock`, all new descriptors. Reviewers should confirm no unrelated bumps. |

## 7. Not done in PR 1

- No Jira or Confluence change.
- No change to `tsconfig.json`, `next.config.js`, `.eslintrc.js` or any existing source file.
- No CI, and no build-gate change.

## 8. Recommended commit message (not used)

```
chore(test): add Vitest, Testing Library and Playwright tooling

- add vitest, jsdom and Testing Library with @lib/* and @modules/* aliases
- name the Vitest config .mts so tsc (moduleResolution: node) does not check it
- add Playwright config (baseURL http://localhost:8000, no webServer)
- add test and test:e2e scripts and a tooling smoke test

Refs: EPMCDMETST-82499
```

---

# PR 2: pagination (EPMCDMETST-82045)

Branch: `feat/EPMCDMETST-82045-pagination`, stacked on `chore/EPMCDMETST-82499-test-tooling` (`db48ab8`). Date of the runs: 2026-12-23.

## Files

| File | Change |
|---|---|
| `src/lib/util/pagination.ts` | Added. `PRODUCT_LIMIT`, `MAX_PAGE`, `PRICE_SORT_CHUNK`, `parsePage`, `getTotalPages`. |
| `src/lib/data/products.ts` | Modified. `listProductsWithSort` default `page` 0 to 1, one request per page for `created_at` with `order=-created_at`, interim price path, `nextPage` is a page number. `listProducts` untouched. |
| `src/modules/store/templates/paginated-products.tsx` | Modified. Shared `PRODUCT_LIMIT`, one refetch of the last page when the page is out of range. |
| `src/modules/store/templates/index.tsx`, `src/modules/categories/templates/index.tsx`, `src/modules/collections/templates/index.tsx` | Modified. `parseInt(page)` replaced by `parsePage(page)`. |
| `scripts/seed-products.mjs` | Added. Seeds 130 sample products through the Admin API (82056). |
| `src/lib/util/__tests__/pagination.test.ts`, `src/lib/data/__tests__/products.test.ts`, `src/modules/store/templates/__tests__/paginated-products.test.tsx`, `src/lib/util/__tests__/seed-products.test.ts` | Added. 65 unit and component tests. |
| `e2e/pagination.spec.ts` | Added. 8 Playwright tests (6 pass, 2 skip). |

## Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | 19 errors, identical set to the baseline |
| `yarn test` | 5 files, 67 tests passed |
| Playwright | 6 passed, 2 skipped (3.6 min) |
| `seed-products.mjs --dry-run` and argument checks | As expected. Not run against the backend. |
| `next build` | Not re-run for this PR |

## How it was made

`codemie-claude -p ... --allowedTools Read Write Edit --permission-mode acceptEdits`, run from the repository root with an instruction file (`.codemie/pr2-claude-prompt.md`, not committed). It reported 12 files created or edited and ran no commands. Every changed source file was read back before running anything; the test files were checked by their results and test names, not read line by line. The test runs, the type check, the seed dry-run checks and the Playwright run were run directly.

The generated code contradicted one instruction I had written (`parsePage("99999")` with no `totalPages`). The tool followed the `MAX_PAGE` cap and said so; the test asserts the cap.

## Risks and open items

- Sorting by price still uses the interim 100-product path until PR 3 (82059). Latest Arrivals now uses the backend order `-created_at`, which the S6 checks showed is newest first.
- `paginated-products.tsx` still contains the old `order = "created_at"` block. The data layer overrides it. PR 3 replaces it (decision D5).
- The seed script has not been run for real. Running it here would add 130 products to the 130 already present.
- Category and collection paging cannot be tested on this backend's data (each category has 1 product, no collections).
- PR size is over the plan's 400-line guide; see the PR description.

---

# PR 3: sorting (EPMCDMETST-82044)

Branch: `feat/EPMCDMETST-82044-sorting`, stacked on `feat/EPMCDMETST-82045-pagination` (`013fe25`). Date of the runs: 2026-12-23.

## Files

| File | Change |
|---|---|
| `src/lib/util/sort-products.ts` | Rewritten. Pure, non-mutating, unpriced last, deterministic tie-break. |
| `src/lib/data/products.ts` | Modified. Bounded in-memory price sort, `normalizeSort`. |
| `src/lib/util/pagination.ts` | Modified. `PRICE_SORT_FETCH_CAP`. |
| `src/modules/store/templates/paginated-products.tsx` | Modified. `order` is `-created_at`. |
| `src/modules/store/templates/index.tsx`, `src/modules/categories/templates/index.tsx`, `src/modules/collections/templates/index.tsx` | Modified. `normalizeSort`, `sortBy?: string`, `sort-by-container` test id on store and collections. |
| `src/modules/store/components/refinement-list/index.tsx` | Modified. Removes `page` on a sort change. |
| `src/lib/util/__tests__/sort-products.test.ts`, `src/modules/store/components/refinement-list/__tests__/refinement-list.test.tsx`, `src/modules/store/templates/__tests__/templates-sort.test.tsx` | Added. |
| `src/lib/data/__tests__/products.test.ts`, `src/lib/util/__tests__/pagination.test.ts` | Modified. |
| `e2e/sorting.spec.ts` | Added. |

## Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | 19 errors, identical set to the baseline |
| `yarn test` | 8 files, 148 tests passed (one generated test was fixed first) |
| Playwright | 5 passed and 1 skipped; the skipped one passed when re-run with the backend URL and key from the environment |
| `next build` | Not run |

## How it was made

`codemie-claude -p ... --allowedTools Read Write Edit --permission-mode acceptEdits` from the repository root, with an instruction file (`.codemie/pr3-claude-prompt.md`, not committed). It reported 14 files and ran no commands. I read back `sort-products.ts` and the `products.ts`, `pagination.ts`, refinement-list and `paginated-products.tsx` diffs. The tests, `tsc` and Playwright were run directly. The one fix I made was to `refinement-list.test.tsx`, by hand.

## Risks and open items

- Price-sorted listings are capped at 500 products (A6); beyond that the later pages are empty while `count` shows the backend total. The README (82060) must say so.
- The cost of fetching up to 500 products per price-sorted request was not measured.
- `sortProducts` changed from in-place sorting to returning a new array. A search of `src` found one caller outside tests (`src/lib/data/products.ts`), which uses the returned array.

---

# PR 4: product search (EPMCDMETST-82046)

Branch: `feat/EPMCDMETST-82046-product-search`, stacked on `feat/EPMCDMETST-82044-sorting` (`ace3363`). Date of the runs: 2026-12-23.

## Files

| File | Change |
|---|---|
| `src/lib/util/search.ts` | Added. `SEARCH_QUERY_MAX_LENGTH`, `normalizeQuery`. |
| `src/lib/data/products.ts` | Modified. `listProducts` gets an optional `cacheMode`. |
| `src/modules/layout/components/search-box/index.tsx` | Added. Client search form. |
| `src/modules/layout/templates/nav/index.tsx` | Modified. Search row under the header. |
| `src/modules/search/templates/index.tsx`, `search-results.tsx`, `search-results-view.tsx` | Added. |
| `src/app/[countryCode]/(main)/search/page.tsx` | Added. The route. |
| `src/lib/util/__tests__/search.test.ts`, `src/modules/layout/components/search-box/__tests__/search-box.test.tsx`, `src/modules/search/templates/__tests__/search-template.test.tsx` | Added. |
| `src/lib/data/__tests__/products.test.ts` | Modified. `cacheMode` and `q` tests appended. |
| `e2e/search.spec.ts` | Added. 11 Playwright tests. |

## Verification

| Check | Result |
|---|---|
| `tsc --noEmit` | 19 errors, identical set to the baseline |
| `yarn test` | 11 files, 197 tests passed |
| Playwright | 9 passed and 2 failed on the first full run; the 2 were fixed in the spec and passed on their own. The full suite was not re-run. |
| `next build` | Not run |

## How it was made

`codemie-claude -p ... --allowedTools Read Write Edit --permission-mode acceptEdits` from the repository root, with an instruction file (`.codemie/pr4-claude-prompt.md`, not committed). It reported 13 files created or edited, and ran no commands. It reported four guesses or contradictions: it mocked `search-results` for the whole template test file and loaded the real one with `vi.importActual`; it could only confirm that an input component exists in `@medusajs/ui`, not read its export line; it passed `data-testid` to `InteractiveLink`, whose props type does not list it; and the page-3 click in the paging test needs at least 25 matches. All of these compiled and passed. I read back `search.ts`, the search box, `search-results.tsx`, `search-results-view.tsx`, the search template, the route and the `products.ts` and nav diffs. I did not read the test files line by line. The unit tests, `tsc`, the browser runs and the one spec fix were done directly.

## Risks and open items

- E2E for search (82051) was on hold until OQ-F; it was built on the A4 default.
- `%` and `_` are not escaped, by design. The README must say so.
- The nav input is not pre-filled from the URL.
- No `next build` run, so the production build behaviour of `cacheMode: "no-store"` together with the cache tags is not confirmed. In development no warning appeared.
- The nav now carries an extra row on every page that uses it. I checked four pages at two widths only.

---

# PR 5: README (EPMCDMETST-82599 docs)

Branch: `docs/EPMCDMETST-82599-readme`, stacked on `feat/EPMCDMETST-82046-product-search` (`f447d7c`). Date: 2026-12-23.

| File | Change |
|---|---|
| `README.md` | Modified. One new section, "Product discovery: pagination, sorting and search", inserted before "Payment integrations". +131 / -0 lines. |
| `docs/sdlc/04-development/*.md` | Modified. This PR 5 note. |

## Verification

- This PR changes documentation only, so I did not re-run `yarn test`, `tsc` or Playwright. The last full runs were on PR 4's commit, which this branch contains unchanged.
- The README text was checked for secret-like strings (`pk_d`, `JWT_SECRET=`, `COOKIE_SECRET=`, `PGPASSWORD=`, `postgres://`): none found.
- I did not render the README in GitHub. The section uses plain Markdown tables and code blocks.

## How it was made

Written directly by me from the verified results of the earlier steps (the 82498 checks, the test runs and the source files), not through `codemie-claude`. Two of my own draft sentences were corrected before inserting them, because they said more than I had verified (the handle search and the seed script).

## Risks and open items

- The README states the verified results for one backend version (2.18.0) on one machine.
- The environment variable table lists names only. The values of the publishable key and the admin credentials are not in the README or any file in this repository.
- The README keeps the existing deprecation banner and the generic starter text, which still say the backend runs on port 9000.

---

# Blank search fix (EPMCDMETST-82046, 2026-12-24)

Committed on `docs/EPMCDMETST-82599-readme` (PR 5), not on PR 4's branch.

| File | Change |
|---|---|
| `src/modules/layout/components/search-box/index.tsx` | `method="dialog"` on the search form, with a comment. |

- **Cause:** submitting before hydration, when `onSubmit` is not attached yet, made the browser submit the form natively and go to `/de/store?q=`.
- **Effect:** a native submit is now a no-op, so a blank query cannot navigate (decision D4).
- **Open item:** a real term submitted before hydration also does nothing and has to be submitted again. See the known intermittent failure in `unit-test-summary.md`. Letting early searches reach `/search` would need a change to D4.
