import { round2 } from "@/lib/money"

export const EARNINGS_PERIODS = ["1D", "1W", "1M", "6M"] as const
export type EarningsPeriod = (typeof EARNINGS_PERIODS)[number]

/** India has no daylight saving, so a fixed offset keeps buckets exact. */
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const TIME_ZONE = "Asia/Kolkata"

export interface EarningsBucket {
  key: string
  label: string
  title: string
  start: Date
}

export interface EarningsWindow {
  period: EarningsPeriod
  rangeLabel: string
  groupFormat: string
  buckets: EarningsBucket[]
  start: Date
  end: Date
}

export interface EarningsPoint {
  key: string
  label: string
  title: string
  total: number
}

export interface EarningsSeries {
  period: EarningsPeriod
  rangeLabel: string
  total: number
  points: EarningsPoint[]
}

/** API payload: the chart series plus the authoritative wallet balance. */
export interface EarningsResponse extends EarningsSeries {
  balance: number
}

interface IstParts {
  year: number
  month: number
  day: number
  hour: number
}

const weekdayFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  timeZone: TIME_ZONE,
})
const dayFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  timeZone: TIME_ZONE,
})
const monthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  timeZone: TIME_ZONE,
})
const monthTitleFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
  timeZone: TIME_ZONE,
})
const hourFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  hour12: true,
  timeZone: TIME_ZONE,
})
const dateTitleFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: TIME_ZONE,
})
const hourTitleFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  hour12: true,
  timeZone: TIME_ZONE,
})

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function istParts(date: Date): IstParts {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
  }
}

function fromIstParts(
  year: number,
  month: number,
  day: number,
  hour = 0
): Date {
  return new Date(Date.UTC(year, month, day, hour) - IST_OFFSET_MS)
}

function startOfIstHour(date: Date): Date {
  return new Date(
    Math.floor((date.getTime() + IST_OFFSET_MS) / HOUR_MS) * HOUR_MS -
      IST_OFFSET_MS
  )
}

function startOfIstDay(date: Date): Date {
  const parts = istParts(date)
  return fromIstParts(parts.year, parts.month, parts.day)
}

function keyForDay(date: Date): string {
  const parts = istParts(date)
  return `${parts.year}-${pad(parts.month + 1)}-${pad(parts.day)}`
}

function keyForHour(date: Date): string {
  return `${keyForDay(date)}T${pad(istParts(date).hour)}`
}

function keyForMonth(date: Date): string {
  const parts = istParts(date)
  return `${parts.year}-${pad(parts.month + 1)}`
}

function compactHour(date: Date): string {
  return hourFormatter
    .format(date)
    .replace(/\s+/g, "")
    .replace(/am$/, "a")
    .replace(/pm$/, "p")
}

export function isEarningsPeriod(value: unknown): value is EarningsPeriod {
  return (
    typeof value === "string" &&
    (EARNINGS_PERIODS as readonly string[]).includes(value)
  )
}

export function createEarningsWindow(
  period: EarningsPeriod,
  now: Date = new Date()
): EarningsWindow {
  const end = now

  if (period === "1D") {
    const lastHour = startOfIstHour(now)
    const start = new Date(lastHour.getTime() - 23 * HOUR_MS)
    const buckets: EarningsBucket[] = []
    for (let index = 0; index < 24; index += 1) {
      const bucketStart = new Date(start.getTime() + index * HOUR_MS)
      buckets.push({
        key: keyForHour(bucketStart),
        label: compactHour(bucketStart),
        title: hourTitleFormatter.format(bucketStart),
        start: bucketStart,
      })
    }
    return {
      period,
      rangeLabel: "last 24 hours",
      groupFormat: "%Y-%m-%dT%H",
      buckets,
      start,
      end,
    }
  }

  if (period === "1W") {
    const today = startOfIstDay(now)
    const start = new Date(today.getTime() - 6 * DAY_MS)
    const buckets: EarningsBucket[] = []
    for (let index = 0; index < 7; index += 1) {
      const bucketStart = new Date(start.getTime() + index * DAY_MS)
      buckets.push({
        key: keyForDay(bucketStart),
        label: weekdayFormatter.format(bucketStart),
        title: dateTitleFormatter.format(bucketStart),
        start: bucketStart,
      })
    }
    return {
      period,
      rangeLabel: "last 7 days",
      groupFormat: "%Y-%m-%d",
      buckets,
      start,
      end,
    }
  }

  if (period === "1M") {
    const today = startOfIstDay(now)
    const start = new Date(today.getTime() - 29 * DAY_MS)
    const buckets: EarningsBucket[] = []
    for (let index = 0; index < 30; index += 1) {
      const bucketStart = new Date(start.getTime() + index * DAY_MS)
      buckets.push({
        key: keyForDay(bucketStart),
        label: dayFormatter.format(bucketStart),
        title: dateTitleFormatter.format(bucketStart),
        start: bucketStart,
      })
    }
    return {
      period,
      rangeLabel: "last 30 days",
      groupFormat: "%Y-%m-%d",
      buckets,
      start,
      end,
    }
  }

  const parts = istParts(now)
  const firstMonth = parts.month - 5
  const start = fromIstParts(parts.year, firstMonth, 1)
  const buckets: EarningsBucket[] = []
  for (let index = 0; index < 6; index += 1) {
    const bucketStart = fromIstParts(parts.year, firstMonth + index, 1)
    buckets.push({
      key: keyForMonth(bucketStart),
      label: monthFormatter.format(bucketStart),
      title: monthTitleFormatter.format(bucketStart),
      start: bucketStart,
    })
  }

  return {
    period,
    rangeLabel: "last 6 months",
    groupFormat: "%Y-%m",
    buckets,
    start,
    end,
  }
}

export function buildEarningsSeries(
  window: EarningsWindow,
  rows: Array<{ _id: string; total: number }>
): EarningsSeries {
  const totals = new Map<string, number>()
  for (const row of rows) {
    const value = Number(row.total)
    if (!Number.isFinite(value) || value === 0) continue
    totals.set(row._id, (totals.get(row._id) ?? 0) + value)
  }

  const points: EarningsPoint[] = window.buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    title: bucket.title,
    total: round2(totals.get(bucket.key) ?? 0),
  }))

  const total = round2(points.reduce((sum, point) => sum + point.total, 0))

  return {
    period: window.period,
    rangeLabel: window.rangeLabel,
    total,
    points,
  }
}
