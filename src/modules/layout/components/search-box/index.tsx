"use client"

import { FormEvent, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { MagnifyingGlass } from "@medusajs/icons"
import { Input } from "@medusajs/ui"

import { normalizeQuery } from "@lib/util/search"

const SearchBox: React.FC = () => {
  const [value, setValue] = useState("")
  const router = useRouter()
  const params = useParams()

  const rawCountryCode = params?.countryCode
  const countryCode =
    typeof rawCountryCode === "string" && rawCountryCode ? rawCountryCode : ""

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    const q = normalizeQuery(value)

    if (!q || !countryCode) {
      return
    }

    router.push(`/${countryCode}/search?${new URLSearchParams({ q }).toString()}`)
  }

  // "dialog" makes a native submit a no-op, so submitting before hydration (when
  // onSubmit is not attached yet) cannot navigate to ?q=.
  return (
    <form
      method="dialog"
      role="search"
      onSubmit={onSubmit}
      data-testid="nav-search-form"
      className="flex w-full items-center gap-x-2"
    >
      <label htmlFor="nav-search-input" className="sr-only">
        Search products
      </label>
      <Input
        id="nav-search-input"
        type="search"
        name="q"
        autoComplete="off"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search products"
        data-testid="nav-search-input"
      />
      <button
        type="submit"
        aria-label="Search"
        data-testid="nav-search-submit"
        className="flex items-center justify-center p-2 text-ui-fg-subtle hover:text-ui-fg-base"
      >
        <MagnifyingGlass />
      </button>
    </form>
  )
}

export default SearchBox
