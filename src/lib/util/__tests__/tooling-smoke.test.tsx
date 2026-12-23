// Tooling smoke test: proves the aliases, jsdom, JSX transform and jest-dom matchers work.
import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { isEmpty } from "@lib/util/isEmpty"

describe("test tooling", () => {
  it("resolves @lib alias and runs isEmpty", () => {
    expect(isEmpty("   ")).toBe(true)
    expect(isEmpty({ a: 1 })).toBe(false)
  })

  it("renders React with jsdom and jest-dom matchers", () => {
    render(<p>hello tooling</p>)
    expect(screen.getByText("hello tooling")).toBeInTheDocument()
  })
})
