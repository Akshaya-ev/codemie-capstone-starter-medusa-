import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"

import RefinementList from "../index"
import type { SortOptions } from "../sort-products"

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver

const push = vi.fn()
let search = ""

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/de/store",
  useSearchParams: () => new URLSearchParams(search),
}))

function renderList(sortBy: SortOptions = "created_at") {
  render(<RefinementList sortBy={sortBy} data-testid="sort-by-container" />)
}

describe("RefinementList", () => {
  beforeEach(() => {
    push.mockClear()
    search = ""
  })

  it("renders the three sort labels and marks the active one", () => {
    renderList()

    const labels = screen.getAllByTestId("radio-label")
    expect(labels.map((l) => l.textContent)).toEqual([
      "Latest Arrivals",
      "Price: Low -> High",
      "Price: High -> Low",
    ])
    expect(screen.getByText("Latest Arrivals")).toHaveAttribute(
      "data-active",
      "true"
    )
    expect(screen.getByText("Price: Low -> High")).toHaveAttribute(
      "data-active",
      "false"
    )
    expect(screen.getByText("Price: High -> Low")).toHaveAttribute(
      "data-active",
      "false"
    )
  })

  it("drops the page param when the sort changes", () => {
    search = "page=3&sortBy=created_at"
    renderList()

    fireEvent.click(screen.getByText("Price: Low -> High"))

    expect(push).toHaveBeenCalledTimes(1)
    expect(push).toHaveBeenCalledWith("/de/store?sortBy=price_asc")
  })

  it("adds sortBy and drops page when there was no sortBy", () => {
    search = "page=3"
    renderList()

    fireEvent.click(screen.getByText("Price: High -> Low"))

    expect(push).toHaveBeenCalledTimes(1)
    expect(push).toHaveBeenCalledWith("/de/store?sortBy=price_desc")
  })

  it("keeps other params such as q", () => {
    search = "q=shirt&page=2&sortBy=price_asc"
    // The active sort is price_asc, so choosing Latest Arrivals is a real
    // change. Clicking the already-active option fires no change event.
    renderList("price_asc")

    fireEvent.click(screen.getByText("Latest Arrivals"))

    expect(push).toHaveBeenCalledTimes(1)
    const url = push.mock.calls[0][0] as string
    const [path, query] = url.split("?")
    const params = new URLSearchParams(query)

    expect(path).toBe("/de/store")
    expect(params.get("q")).toBe("shirt")
    expect(params.get("sortBy")).toBe("created_at")
    expect(params.has("page")).toBe(false)
    expect(url).not.toContain("page=")
  })

  it("works without any existing params", () => {
    renderList()

    fireEvent.click(screen.getByText("Price: Low -> High"))

    expect(push).toHaveBeenCalledTimes(1)
    expect(push).toHaveBeenCalledWith("/de/store?sortBy=price_asc")
  })

  it("does not navigate when the active sort is clicked again", () => {
    search = "page=2&sortBy=created_at"
    renderList("created_at")

    fireEvent.click(screen.getByText("Latest Arrivals"))

    expect(push).not.toHaveBeenCalled()
  })
})
