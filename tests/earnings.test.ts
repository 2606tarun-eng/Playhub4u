import { describe, expect, it } from "vitest"
import {
  buildEarningsSeries,
  createEarningsWindow,
  EARNINGS_PERIODS,
  isEarningsPeriod,
} from "@/lib/earnings"

// 2026-12-04 00:00 IST
const IST_MIDNIGHT = new Date("2026-12-03T18:30:00.000Z")

describe("earnings period helpers", () => {
  it("recognises only supported periods", () => {
    for (const period of EARNINGS_PERIODS) {
      expect(isEarningsPeriod(period)).toBe(true)
    }
    expect(isEarningsPeriod("1Y")).toBe(false)
    expect(isEarningsPeriod(null)).toBe(false)
  })

  it("builds 24 trailing hourly buckets for 1D in IST", () => {
    const now = new Date("2026-12-03T10:20:00.000Z") // 15:50 IST
    const window = createEarningsWindow("1D", now)
    expect(window.buckets).toHaveLength(24)
    expect(window.buckets.at(-1)?.key).toBe("2026-12-03T15")
    expect(window.buckets[0]?.key).toBe("2026-12-02T16")
    expect(window.buckets.at(-1)?.label).toBe("3p")
    expect(new Set(window.buckets.map((b) => b.key)).size).toBe(24)
  })

  it("uses the IST calendar day for the 1W window", () => {
    const window = createEarningsWindow("1W", IST_MIDNIGHT)
    expect(window.buckets).toHaveLength(7)
    expect(window.buckets.at(-1)).toMatchObject({
      key: "2026-12-04",
      label: "Fri",
    })
    expect(window.buckets[0]?.key).toBe("2026-11-28")
    expect(window.start.toISOString()).toBe("2026-11-27T18:30:00.000Z")
    expect(window.end).toBe(IST_MIDNIGHT)
  })

  it("builds 30 daily buckets for 1M", () => {
    const window = createEarningsWindow("1M", IST_MIDNIGHT)
    expect(window.buckets).toHaveLength(30)
    expect(window.buckets[0]?.key).toBe("2026-11-05")
    expect(window.buckets.at(-1)?.key).toBe("2026-12-04")
    expect(window.groupFormat).toBe("%Y-%m-%d")
  })

  it("groups six calendar months for 6M", () => {
    const window = createEarningsWindow("6M", IST_MIDNIGHT)
    expect(window.buckets).toHaveLength(6)
    expect(window.buckets.map((b) => b.key)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ])
    expect(window.buckets[0]?.label).toBe("Jul")
    expect(window.groupFormat).toBe("%Y-%m")
    expect(window.start.toISOString()).toBe("2026-06-30T18:30:00.000Z")
  })
})

describe("buildEarningsSeries", () => {
  it("fills every bucket, ignores unknown keys and rounds rupees", () => {
    const window = createEarningsWindow("1W", IST_MIDNIGHT)
    const series = buildEarningsSeries(window, [
      { _id: "2026-12-04", total: 12.345 },
      { _id: "2026-12-02", total: 0.1 },
      { _id: "2026-12-02", total: 0.2 },
      { _id: "2026-01-01", total: 99 },
      { _id: "2026-12-01", total: Number.NaN },
    ])

    expect(series.points).toHaveLength(7)
    expect(series.points.at(-1)).toMatchObject({
      key: "2026-12-04",
      total: 12.35,
    })
    expect(
      series.points.find((point) => point.key === "2026-12-02")?.total
    ).toBe(0.3)
    expect(series.total).toBe(12.65)
  })

  it("returns an all-zero series when there is no activity", () => {
    const window = createEarningsWindow("1D", IST_MIDNIGHT)
    const series = buildEarningsSeries(window, [])
    expect(series.total).toBe(0)
    expect(series.points.every((point) => point.total === 0)).toBe(true)
  })

  it("keeps period metadata for the client", () => {
    const window = createEarningsWindow("6M", IST_MIDNIGHT)
    const series = buildEarningsSeries(window, [])
    expect(series.period).toBe("6M")
    expect(series.rangeLabel).toBe("last 6 months")
  })
})
