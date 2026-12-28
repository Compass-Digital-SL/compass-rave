import { describe, expect, it } from "vitest"

import { cn } from "@/lib/utils"

describe("cn", () => {
  it("joins truthy class names", () => {
    expect(cn("a", "b")).toBe("a b")
  })

  it("drops falsy values", () => {
    expect(cn("a", false, null, undefined, "", "b")).toBe("a b")
  })

  it("supports conditional object syntax", () => {
    expect(cn("base", { active: true, hidden: false })).toBe("base active")
  })

  it("flattens arrays of classes", () => {
    expect(cn(["a", "b"], "c")).toBe("a b c")
  })

  it("merges conflicting Tailwind utilities, keeping the last", () => {
    expect(cn("px-2", "px-4")).toBe("px-4")
    expect(cn("p-2 px-4")).toBe("p-2 px-4")
    expect(cn("text-sm text-lg")).toBe("text-lg")
  })

  it("lets a later conditional class override an earlier Tailwind utility", () => {
    expect(cn("bg-red-500", { "bg-blue-500": true })).toBe("bg-blue-500")
  })
})
