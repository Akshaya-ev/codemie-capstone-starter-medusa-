import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import SearchBox from "../index"

const push = vi.fn()
let params: Record<string, unknown> = { countryCode: "de" }

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useParams: () => params,
}))

function setup() {
  render(<SearchBox />)
  const input = screen.getByLabelText("Search products") as HTMLInputElement
  const form = screen.getByRole("search")
  return { input, form }
}

function type(input: HTMLInputElement, value: string) {
  fireEvent.change(input, { target: { value } })
}

describe("SearchBox", () => {
  beforeEach(() => {
    push.mockClear()
    params = { countryCode: "de" }
  })

  it("renders a search form, a search input and a Search button", () => {
    const { input } = setup()
    expect(screen.getByRole("search")).toBeInTheDocument()
    expect(input).toHaveAttribute("type", "search")
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument()
  })

  it("pushes the search URL on submit", () => {
    const { input, form } = setup()
    type(input, "shirt")
    fireEvent.submit(form)
    expect(push).toHaveBeenCalledTimes(1)
    expect(push).toHaveBeenCalledWith("/de/search?q=shirt")
  })

  it("pushes the search URL when the button is clicked", () => {
    const { input } = setup()
    type(input, "shirt")
    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    expect(push).toHaveBeenCalledWith("/de/search?q=shirt")
  })

  it("encodes special characters so they round-trip", () => {
    const { input, form } = setup()
    const term = 'a&b "x" [script]'
    type(input, term)
    fireEvent.submit(form)

    const url = push.mock.calls[0][0] as string
    const search = url.slice(url.indexOf("?"))
    expect(new URLSearchParams(search).get("q")).toBe(term)

    const query = url.slice(url.indexOf("?") + 1)
    expect(query.startsWith("q=")).toBe(true)
    const value = query.slice(2)
    expect(value).not.toMatch(/[ "&]/)
  })

  it("normalises surrounding and repeated whitespace", () => {
    const { input, form } = setup()
    type(input, "  red   shirt ")
    fireEvent.submit(form)
    const url = push.mock.calls[0][0] as string
    expect(new URLSearchParams(url.split("?")[1]).get("q")).toBe("red shirt")
  })

  it.each(["", "   "])("does not push for the blank query %j", (value) => {
    const { input, form } = setup()
    type(input, value)
    fireEvent.submit(form)
    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    expect(push).not.toHaveBeenCalled()
  })

  it("truncates a 150-character query to 100 characters", () => {
    const { input, form } = setup()
    type(input, "a".repeat(150))
    fireEvent.submit(form)
    const url = push.mock.calls[0][0] as string
    expect(new URLSearchParams(url.split("?")[1]).get("q")).toHaveLength(100)
  })

  it("does not push without a country code", () => {
    params = {}
    const { input, form } = setup()
    type(input, "shirt")
    fireEvent.submit(form)
    expect(push).not.toHaveBeenCalled()
  })

  it("keeps the typed value in the input after submit", () => {
    const { input, form } = setup()
    type(input, "shirt")
    fireEvent.submit(form)
    expect(input.value).toBe("shirt")
  })
})
