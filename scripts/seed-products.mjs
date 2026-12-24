// Seeds sample products through the Medusa Admin API, for pagination, sorting
// and search testing.
//
// Environment variables (names only):
//   MEDUSA_BACKEND_URL     default http://localhost:9000
//   MEDUSA_ADMIN_EMAIL     required unless --dry-run
//   MEDUSA_ADMIN_PASSWORD  required unless --dry-run
//   SEED_CURRENCY          optional; defaults to the first region's currency
//
// Flags:
//   --dry-run   print the plan summary and target URL, make no network call
//   --limit=N   seed only the first N products (1..130)
//
// Idempotent: a product whose handle already exists is skipped, and the
// category and collection are reused when they already exist.

import { pathToFileURL } from "node:url"

export const SEED_TOTAL = 130

const DESCRIPTION =
  "Sample catalogue entry for pagination, sorting and search tests."

export function buildSeedPlan() {
  const products = []

  for (let i = 1; i <= SEED_TOTAL; i++) {
    const nnn = String(i).padStart(3, "0")
    const isShirt = i % 5 === 3 && i <= 123
    const kind = isShirt ? "Shirt" : "Item"

    products.push({
      index: i,
      title: `Seed ${kind} ${nnn}`,
      handle: `seed-${kind.toLowerCase()}-${nnn}`,
      sku: `SEED-${nnn}`,
      description: DESCRIPTION,
      price: i % 10 === 0 ? 25 : 5 + ((i * 7) % 90),
      hasVariants: i !== 44 && i !== 88,
    })
  }

  // Variant without any price
  for (const p of products) {
    if (p.index === 11 || p.index === 22 || p.index === 33) {
      p.price = null
    }
  }

  return {
    category: { name: "Seed Catalogue", handle: "seed-catalogue" },
    collection: { title: "Seed Collection", handle: "seed-collection" },
    products,
  }
}

export function parseArgs(argv) {
  let dryRun = false
  let limit = SEED_TOTAL

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true
    } else if (arg.startsWith("--limit=")) {
      const raw = arg.slice("--limit=".length)
      const n = /^[0-9]+$/.test(raw) ? Number(raw) : NaN
      if (!Number.isInteger(n) || n < 1) {
        throw new Error(
          `Invalid --limit value "${raw}": expected an integer >= 1`
        )
      }
      limit = Math.min(n, SEED_TOTAL)
    }
  }

  return { dryRun, limit }
}

async function api(base, path, { method = "GET", token, body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${data?.message ?? "request failed"}`)
  }

  return data
}

function printSummary(plan, limit, base) {
  const products = plan.products.slice(0, limit)
  const priced = products.filter((p) => p.hasVariants && p.price !== null)
  console.log(`Target: ${base}`)
  console.log(`Products: ${products.length}`)
  console.log(
    `Shirt titles: ${products.filter((p) => /shirt/i.test(p.title)).length}`
  )
  console.log(
    `Unpriced variants: ${products.filter((p) => p.hasVariants && p.price === null).length}`
  )
  console.log(`Without variants: ${products.filter((p) => !p.hasVariants).length}`)
  console.log(`Equal price (25): ${priced.filter((p) => p.price === 25).length}`)
}

async function main() {
  const { dryRun, limit } = parseArgs(process.argv.slice(2))
  const base = (process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(
    /\/+$/,
    ""
  )
  const plan = buildSeedPlan()

  if (dryRun) {
    printSummary(plan, limit, base)
    return
  }

  const email = process.env.MEDUSA_ADMIN_EMAIL
  const password = process.env.MEDUSA_ADMIN_PASSWORD
  if (!email) {
    console.error("Missing environment variable MEDUSA_ADMIN_EMAIL")
    process.exit(1)
  }
  if (!password) {
    console.error("Missing environment variable MEDUSA_ADMIN_PASSWORD")
    process.exit(1)
  }

  const { token } = await api(base, "/auth/user/emailpass", {
    method: "POST",
    body: { email, password },
  })

  const salesChannels = (await api(base, "/admin/sales-channels", { token }))
    .sales_channels
  if (!salesChannels?.length) {
    throw new Error("No sales channel found")
  }
  const salesChannelId = salesChannels[0].id

  const profiles =
    (await api(base, "/admin/shipping-profiles", { token })).shipping_profiles ??
    []
  const shippingProfileId = profiles[0]?.id

  let currency = process.env.SEED_CURRENCY
  if (!currency) {
    const regions = (await api(base, "/admin/regions", { token })).regions
    if (!regions?.length) {
      throw new Error("No region found; set SEED_CURRENCY or create a region")
    }
    currency = regions[0].currency_code
  }

  const { category, collection } = plan

  const foundCategories = (
    await api(base, `/admin/product-categories?handle=${category.handle}`, {
      token,
    })
  ).product_categories
  const categoryId =
    foundCategories?.[0]?.id ??
    (
      await api(base, "/admin/product-categories", {
        method: "POST",
        token,
        body: { name: category.name, handle: category.handle, is_active: true },
      })
    ).product_category.id

  const foundCollections = (
    await api(base, `/admin/collections?handle=${collection.handle}`, { token })
  ).collections
  const collectionId =
    foundCollections?.[0]?.id ??
    (
      await api(base, "/admin/collections", {
        method: "POST",
        token,
        body: { title: collection.title, handle: collection.handle },
      })
    ).collection.id

  let created = 0
  let skipped = 0

  for (const p of plan.products.slice(0, limit)) {
    const existing = await api(
      base,
      `/admin/products?handle=${encodeURIComponent(p.handle)}&fields=id`,
      { token }
    )
    if (existing.products?.length) {
      skipped++
      continue
    }

    await api(base, "/admin/products", {
      method: "POST",
      token,
      body: {
        title: p.title,
        handle: p.handle,
        description: p.description,
        status: "published",
        ...(shippingProfileId ? { shipping_profile_id: shippingProfileId } : {}),
        options: [{ title: "Size", values: ["Standard"] }],
        variants: p.hasVariants
          ? [
              {
                title: "Standard",
                sku: p.sku,
                options: { Size: "Standard" },
                manage_inventory: false,
                prices:
                  p.price === null
                    ? []
                    : [{ amount: p.price, currency_code: currency }],
              },
            ]
          : [],
        sales_channels: [{ id: salesChannelId }],
        categories: [{ id: categoryId }],
        collection_id: collectionId,
      },
    })
    created++
  }

  console.log(`Created ${created}, skipped ${skipped}.`)
  console.log(
    "Reminder: delete the .next folder (the storefront caches product data) after seeding."
  )
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err))
    process.exit(1)
  })
}
