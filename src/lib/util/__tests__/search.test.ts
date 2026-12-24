import { describe, expect, it } from "vitest"
import { normalizeQuery, SEARCH_QUERY_MAX_LENGTH } from "../search"

const hasLoneSurrogate = (s: string) =>
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(
    s
  )

describe("normalizeQuery", () => {
  it("exposes the max length", () => {
    expect(SEARCH_QUERY_MAX_LENGTH).toBe(100)
  })

  describe("positive", () => {
    it("keeps a plain term", () => {
      expect(normalizeQuery("shirt")).toBe("shirt")
    })

    it("trims surrounding whitespace", () => {
      expect(normalizeQuery("  shirt  ")).toBe("shirt")
    })

    it("collapses runs of whitespace", () => {
      expect(normalizeQuery("a   b\t\nc")).toBe("a b c")
    })

    it("uses the first element of an array", () => {
      expect(normalizeQuery(["tee", "x"])).toBe("tee")
    })

    it("does not escape special characters", () => {
      expect(normalizeQuery('a&b "x" [script]')).toBe('a&b "x" [script]')
    })

    it("keeps % and _ as they are", () => {
      expect(normalizeQuery("100%_")).toBe("100%_")
    })
  })

  describe("negative", () => {
    it.each(["", "   ", "\n\t "])("returns an empty string for %j", (raw) => {
      expect(normalizeQuery(raw)).toBe("")
    })

    it("returns an empty string for undefined, null and []", () => {
      expect(normalizeQuery(undefined)).toBe("")
      expect(normalizeQuery(null)).toBe("")
      expect(normalizeQuery([])).toBe("")
    })

    it("returns an empty string for [\"\"]", () => {
      expect(normalizeQuery([""])).toBe("")
    })

    it("returns an empty string for non-string input", () => {
      expect(normalizeQuery(42 as unknown as string)).toBe("")
      expect(normalizeQuery({} as unknown as string)).toBe("")
    })
  })

  describe("boundary", () => {
    it("leaves exactly 100 characters unchanged", () => {
      const s = "a".repeat(100)
      expect(normalizeQuery(s)).toBe(s)
    })

    it("truncates 101 characters to 100", () => {
      expect(normalizeQuery("a".repeat(101))).toBe("a".repeat(100))
    })

    it("truncates 150 characters to 100", () => {
      expect(normalizeQuery("a".repeat(150))).toHaveLength(100)
    })

    it("trims a trailing space exposed by truncation", () => {
      expect(normalizeQuery("a".repeat(99) + " " + "b")).toBe("a".repeat(99))
    })

    it("keeps an emoji at the boundary whole", () => {
      const result = normalizeQuery("a".repeat(99) + "😀" + "b")
      expect(result).toBe("a".repeat(99) + "😀")
      expect(Array.from(result)).toHaveLength(100)
      expect(hasLoneSurrogate(result)).toBe(false)
    })

    it("drops an emoji that starts after the limit", () => {
      const result = normalizeQuery("a".repeat(100) + "😀")
      expect(result).toBe("a".repeat(100))
      expect(hasLoneSurrogate(result)).toBe(false)
    })

    it("handles a very long string without throwing", () => {
      const result = normalizeQuery("x".repeat(10_000))
      expect(Array.from(result)).toHaveLength(100)
    })
  })
})
