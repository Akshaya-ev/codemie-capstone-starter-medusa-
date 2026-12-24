import { Metadata } from "next"

import { parsePage } from "@lib/util/pagination"
import { normalizeQuery } from "@lib/util/search"
import SearchTemplate from "@modules/search/templates"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const sp = await props.searchParams
  const q = normalizeQuery(sp.q)

  return {
    title: q ? `Search: ${q}` : "Search",
    robots: { index: false, follow: true },
  }
}

export default async function SearchPage(props: Props) {
  const { countryCode } = await props.params
  const sp = await props.searchParams
  const q = normalizeQuery(sp.q)
  const page = parsePage(sp.page)

  return <SearchTemplate q={q} page={page} countryCode={countryCode} />
}
