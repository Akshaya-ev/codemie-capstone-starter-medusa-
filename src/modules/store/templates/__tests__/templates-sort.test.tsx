import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { HttpTypes } from "@medusajs/types"

import StoreTemplate from "@modules/store/templates"
import CollectionTemplate from "@modules/collections/templates"
import CategoryTemplate from "@modules/categories/templates"

vi.mock("@modules/store/components/refinement-list", () => ({
  default: ({ sortBy }: { sortBy: string }) => (
    <div data-testid="refinement-stub" data-sortby={sortBy} />
  ),
}))

vi.mock("@modules/store/templates/paginated-products", () => ({
  default: ({ sortBy, page }: { sortBy?: string; page: number }) => (
    <div data-testid="paginated-stub" data-sortby={sortBy} data-page={page} />
  ),
}))

vi.mock("@modules/common/components/interactive-link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string
    children?: React.ReactNode
  }) => <a href={href}>{children}</a>,
}))

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string
    children?: React.ReactNode
  }) => <a href={href}>{children}</a>,
}))

const category = {
  id: "cat_1",
  name: "Shirts",
  handle: "shirts",
  description: "",
  category_children: [],
  parent_category: null,
} as unknown as HttpTypes.StoreProductCategory

const collection = {
  id: "col_1",
  title: "Summer",
  handle: "summer",
  products: [],
} as unknown as HttpTypes.StoreCollection

type Props = { sortBy?: string; page?: string }

const templates: [string, (props: Props) => React.ReactElement][] = [
  [
    "StoreTemplate",
    (props) => <StoreTemplate {...props} countryCode="us" />,
  ],
  [
    "CollectionTemplate",
    (props) => (
      <CollectionTemplate {...props} collection={collection} countryCode="us" />
    ),
  ],
  [
    "CategoryTemplate",
    (props) => (
      <CategoryTemplate {...props} category={category} countryCode="us" />
    ),
  ],
]

const sortCases: [string | undefined, string][] = [
  [undefined, "created_at"],
  ["created_at", "created_at"],
  ["price_asc", "price_asc"],
  ["price_desc", "price_desc"],
  ["foo", "created_at"],
  ["", "created_at"],
]

describe.each(templates)("%s", (_name, renderTemplate) => {
  it.each(sortCases)("sortBy %j is normalised to %s", (sortBy, expected) => {
    render(renderTemplate({ sortBy }))

    expect(screen.getByTestId("refinement-stub")).toHaveAttribute(
      "data-sortby",
      expected
    )
    expect(screen.getByTestId("paginated-stub")).toHaveAttribute(
      "data-sortby",
      expected
    )
  })

  it.each([
    ["abc", "1"],
    ["3", "3"],
  ])("page %j is passed as %s", (page, expected) => {
    render(renderTemplate({ page }))

    expect(screen.getByTestId("paginated-stub")).toHaveAttribute(
      "data-page",
      expected
    )
  })
})
