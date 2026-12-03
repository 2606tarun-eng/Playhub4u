import { describe, expect, it } from "vitest"
import {
  addRupees,
  floorPaise,
  fromPaise,
  round2,
  subRupees,
  toPaise,
} from "@/lib/money"

describe("money helpers", () => {
  it("adds rupees without floating-point drift", () => {
    expect(addRupees(0.1, 0.2)).toBe(0.3)
  })

  it("converts rupees to integer paise and back", () => {
    expect(toPaise(12.34)).toBe(1234)
    expect(fromPaise(1234)).toBe(12.34)
  })

  it("rounds half a paise up instead of losing it to binary floats", () => {
    expect(round2(1.005)).toBe(1.01)
  })

  it("floors paise for revenue-share allocation", () => {
    expect(floorPaise(1234.9)).toBe(1234)
  })

  it("subtracts rupees exactly", () => {
    expect(subRupees(0.3, 0.1)).toBe(0.2)
  })

  it("treats non-finite input as zero", () => {
    expect(toPaise(Number.NaN)).toBe(0)
    expect(toPaise(Number.POSITIVE_INFINITY)).toBe(0)
    expect(fromPaise(Number.NaN)).toBe(0)
    expect(round2(Number.NaN)).toBe(0)
  })
})
