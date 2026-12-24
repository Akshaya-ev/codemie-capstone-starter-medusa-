> ⚠️ This repository is now deprecated. Use the [dtc-starter](https://github.com/medusajs/dtc-starter) instead.

<p align="center">
  <a href="https://www.medusajs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/59018053/229103275-b5e482bb-4601-46e6-8142-244f531cebdb.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    <img alt="Medusa logo" src="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    </picture>
  </a>
</p>

<h1 align="center">
  Medusa Next.js Starter Template
</h1>

<p align="center">
Combine Medusa's modules for your commerce backend with the newest Next.js 15 features for a performant storefront.</p>

<p align="center">
  <a href="https://github.com/medusajs/medusa/blob/master/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
  <a href="https://discord.gg/xpCwq3Kfn8">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
  <a href="https://twitter.com/intent/follow?screen_name=medusajs">
    <img src="https://img.shields.io/twitter/follow/medusajs.svg?label=Follow%20@medusajs" alt="Follow @medusajs" />
  </a>
</p>

### Prerequisites

To use the [Next.js Starter Template](https://medusajs.com/nextjs-commerce/), you should have a Medusa server running locally on port 9000.
For a quick setup, run:

```shell
npx create-medusa-app@latest
```

Check out [create-medusa-app docs](https://docs.medusajs.com/learn/installation) for more details and troubleshooting.

# Overview

The Medusa Next.js Starter is built with:

- [Next.js](https://nextjs.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Typescript](https://www.typescriptlang.org/)
- [Medusa](https://medusajs.com/)

Features include:

- Full ecommerce support:
  - Product Detail Page
  - Product Overview Page
  - Product Collections
  - Cart
  - Checkout with Stripe
  - User Accounts
  - Order Details
- Full Next.js 15 support:
  - App Router
  - Next fetching/caching
  - Server Components
  - Server Actions
  - Streaming
  - Static Pre-Rendering

# Quickstart

### Setting up the environment variables

Navigate into your projects directory and get your environment variables ready:

```shell
cd nextjs-starter-medusa/
mv .env.template .env.local
```

### Install dependencies

Use Yarn to install all dependencies.

```shell
yarn
```

### Start developing

You are now ready to start up your project.

```shell
yarn dev
```

### Open the code and start customizing

Your site is now running at http://localhost:8000!

# Product discovery: pagination, sorting and search

This section covers the catalogue listing, sorting and search behaviour added for Epic EPMCDMETST-82599. Everything here was checked against a local Medusa backend; the versions and results are listed under [Tested environment](#tested-environment).

## Backend prerequisites

The storefront needs a running Medusa v2 backend. Every page calls the backend, and `src/middleware.ts` stops with an error if it is unreachable or has no region.

| What | Variable | Notes |
|---|---|---|
| Backend URL | `MEDUSA_BACKEND_URL` | Defaults to `http://localhost:9000`. Use another URL or port if 9000 is taken. On some machines `localhost` does not resolve to the backend, so `http://127.0.0.1:<port>` can be safer. |
| Publishable API key | `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | `pk_test` in `.env.template` is a **placeholder** and will not work against a real backend. Create a key in the Medusa Admin and link it to a sales channel that has published products. Never commit the real value. |
| Default region | `NEXT_PUBLIC_DEFAULT_REGION` | A country code that exists in one of your regions. If it does not exist, the first region is used. |
| Region | n/a | At least one region is required. |

Variable names only are listed here. Put the values in `.env.local`, which is git-ignored.

## Pagination

- The page size is **12** products (`PRODUCT_LIMIT` in `src/lib/util/pagination.ts`). It applies to the store, category and collection listings and to search results.
- A `page` value that is not a plain positive integer (`abc`, `0`, `-3`, `1.5`, `12abc`, empty) shows page 1.
- A page number past the last page shows the last page. Very large numbers are capped at 10,000 first.
- Latest Arrivals is paginated by the backend (one request per page). Price sorts work differently; see the next section.

## Sorting

Three sort options are supported, through the `sortBy` query parameter:

| `sortBy` | Label | Behaviour |
|---|---|---|
| `created_at` | Latest Arrivals | Newest first. The storefront asks the backend for `order=-created_at`. |
| `price_asc` | Price: Low -> High | Cheapest first. |
| `price_desc` | Price: High -> Low | Most expensive first. |

- An unknown, empty or missing `sortBy` shows **Latest Arrivals**, and that option is shown as the active one.
- Changing the sort removes the `page` parameter, so you start on page 1. Other parameters are kept.
- Products with **no price, or no variants, always come last**, in both price directions. A price of 0 counts as a price. Ties are broken newest first, then by product id, so the order is stable.
- **How price sorting works, and its limit.** The Medusa Store API cannot order products by price (see the results below). The storefront therefore fetches up to **500** products in chunks of 100 (`PRICE_SORT_FETCH_CAP` in `src/lib/util/pagination.ts`), sorts them in memory and returns the requested page. If the catalogue has more than 500 products, a price-sorted listing only covers the first 500 products the backend returns, while the product count shown still reflects the backend total, so the later pages are empty. How long a 500-product fetch takes has not been measured.

## Search

- The search box is in the header, below the navigation bar, on pages that use the main navigation. It is a form with the role `search`, a label for screen readers and a submit button.
- Submitting goes to `/{countryCode}/search?q=<term>`, for example `/de/search?q=shirt`.
- The term is trimmed, runs of whitespace become one space, and it is cut to **100 characters** (counted as code points, so an emoji is never split). A blank or whitespace-only term does nothing: no navigation and no request to the backend. Opening `/search` directly with no term shows a prompt.
- Results use the page size of 12 and the same pagination controls. They are in the backend's default order, and there is no sort control on the search page.
- A term with no matches shows a "No products found" message with a link to the full catalogue. If the backend request fails, an error message with a retry link is shown, and only the length of the term is logged.
- The search page is marked `noindex`. Product requests for search are not cached.
- The backend matches the term against more than titles. In our checks it matched product titles, descriptions, variant titles and SKUs. A search for a hyphenated handle fragment (`capstone-shirt`) returned nothing, but the hyphen may be the reason, so whether handles are searched was not established. It is case-insensitive and matches substrings.
- **`%` and `_` are not escaped.** The backend treats them as SQL wildcards, so a term such as `sh%t` can match more than the literal text. This is a known limitation.
- The search box is not pre-filled from the URL, so after a search the input is empty.

## Local backend and sample data

The sample data used for these features is a catalogue of more than 100 published products, with these properties: a group of products sharing one price, a few variants with no price, a few products with no variants, and about 25 titles containing `shirt`.

`scripts/seed-products.mjs` creates 130 such products through the Medusa Admin API. It needs a running backend with an admin user, one sales channel and one region.

```shell
# Show what would be created. No network calls, no credentials needed.
node scripts/seed-products.mjs --dry-run

# Create the products (credentials come from the environment only)
MEDUSA_BACKEND_URL=http://127.0.0.1:9001 \
MEDUSA_ADMIN_EMAIL=<admin-email> \
MEDUSA_ADMIN_PASSWORD=<admin-password> \
node scripts/seed-products.mjs
```

On Windows `cmd`, set the variables with `set NAME=value` first. `--limit=N` seeds only the first N products. The script is idempotent: a product whose handle already exists is skipped. It is written to create one category (`seed-catalogue`) and one collection (`seed-collection`) holding the products, so category and collection pages can be paged too. **Only `--dry-run` and the argument and credential checks have been run. The script has not been run against a backend**, so the Admin API calls it makes are untested. The 130 products used in our checks were loaded with a separate script, outside this repository, written for the same data shape. After seeding, delete the `.next` folder, because the storefront caches product data.

If you also load Medusa's official demo seed, the totals change: it adds 4 products, 2 of which (T-Shirt and Sweatshirt) contain `shirt`. Set `E2E_EXPECTED_PRODUCTS` and `E2E_SHIRT_COUNT` to match (see below).

## Tests

```shell
yarn test        # unit and component tests (Vitest, Testing Library, jsdom)
yarn test:e2e    # Playwright end-to-end tests
```

- Unit tests live in `__tests__` folders next to the code (`src/**/*.test.ts` and `.tsx`). `yarn test` does not need a backend.
- The end-to-end tests are in `e2e/`. They need the **backend and the storefront already running**, because `playwright.config.ts` has no `webServer` block. They open the storefront at `http://localhost:8000`.
- To use an installed Microsoft Edge, and avoid downloading a browser, set `PW_CHANNEL=msedge`. Without it, Playwright looks for its own Chromium, which needs a separate install (`npx playwright install chromium`).
- Environment variables read by the E2E tests (names only):

| Variable | Purpose | Default |
|---|---|---|
| `E2E_COUNTRY_CODE` | Country code in the URLs (`/<code>/store`) | `us` |
| `E2E_EXPECTED_PRODUCTS` | Total products in the catalogue | `130` |
| `E2E_SHIRT_COUNT` | Products matching the search term `shirt` | `25` |
| `E2E_CATEGORY_HANDLE` | A category with more than 12 products. Without it the category paging test is skipped. | not set |
| `E2E_COLLECTION_HANDLE` | A collection with more than 12 products. Without it the collection paging test is skipped. | not set |
| `E2E_BACKEND_URL` and `E2E_PUBLISHABLE_KEY` | Both are needed for the check that Latest Arrivals matches the backend's newest-first order. Without them that test is skipped. | not set |

The specs assume the catalogue described above. The full sorting and paging walks take several minutes on a development server.

## Tested environment

| Item | Value |
|---|---|
| Node.js | v26.12.0 |
| Yarn | 4.12.0 (the release bundled in `.yarn/releases`) |
| Next.js | 15.3.9 |
| Medusa backend | 2.18.0, the official `medusa-starter-default` template, PostgreSQL 16.14 |
| Backend port used | 9001 (port 9000 was occupied on the test machine) |
| Test browser | Microsoft Edge, through `PW_CHANNEL=msedge` |
| Catalogue | 130 published products, one region (Europe, eur) |

The supported Node range is `^22.22.2 || ^24.15.0 || >=26.0.0` (the `engines` field in `package.json`), which is what the test tooling (Vitest and jsdom) requires. Only v26.12.0 was tested.

### Backend API results (EPMCDMETST-82498)

Checked with read-only requests against `GET /store/products` on the backend above. A key and a region id were sent, as the storefront does.

| # | Check | Result |
|---|---|---|
| 1 | `q` free-text filter | Works. `q=shirt` returned 25 of 130 products. Case-insensitive and substring-based. A blank `q` returns **every** product. `%` and `_` act as wildcards. A NUL byte (`%00`) returns HTTP 500. A repeated `q` or an unknown query parameter returns HTTP 400. |
| 2 | `created_at` direction | `order=created_at` returns the **oldest** product first (this is also the default order). `order=-created_at` returns the newest first. |
| 3 | Ordering by price | **Not supported.** Price fields such as `variants.calculated_price` return HTTP 500. `variants.prices.amount` is accepted but does not sort by price (ascending and descending gave the same sequence). |
| 4 | `count` | Correct total (130) for every `limit` and `offset` tried, including past the end. Paging all 130 products at `limit=12` gave 11 pages with no duplicates or gaps. |
| 5 | `x-medusa-locale` header | Accepted (HTTP 200), with no visible effect. This backend has no locale module (`GET /store/locales` returns 404), so this is weak evidence. |

Other results worth knowing: a negative `offset` or `limit`, an unknown `order` field and `order=created_at:asc` return HTTP 500. The storefront therefore validates `page`, `sortBy` and `q` before calling the backend.

## Known limitations

- Price-sorted listings cover at most 500 products (see Sorting).
- `%` and `_` in search terms are not escaped (see Search).
- A search submitted before the page's JavaScript has loaded does nothing; the term stays in the box and has to be submitted again. The end-to-end test "the search box is reachable and submits with Enter" can fail intermittently, probably for this reason.
- The keyboard and screen-reader behaviour of the existing sort and pagination controls was not changed. The end-to-end tests click them and do not test keyboard use.
- The category and collection paging tests need your own data (see the variables above).
- `next build` ignores type and lint errors (`next.config.js`), and `tsc --noEmit` reports 19 errors that already existed before this work. Check `tsc` when changing code.

# Payment integrations

By default this starter supports the following payment integrations

- [Stripe](https://stripe.com/)

To enable the integrations you need to add the following to your `.env.local` file:

```shell
NEXT_PUBLIC_STRIPE_KEY=<your-stripe-public-key>
```

You'll also need to setup the integrations in your Medusa server. See the [Medusa documentation](https://docs.medusajs.com) for more information on how to configure [Stripe](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe#main).

# Resources

## Learn more about Medusa

- [Website](https://www.medusajs.com/)
- [GitHub](https://github.com/medusajs)
- [Documentation](https://docs.medusajs.com/)

## Learn more about Next.js

- [Website](https://nextjs.org/)
- [GitHub](https://github.com/vercel/next.js)
- [Documentation](https://nextjs.org/docs)
