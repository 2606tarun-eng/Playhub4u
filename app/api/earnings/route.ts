import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import {
  buildEarningsSeries,
  createEarningsWindow,
  type EarningsResponse,
  isEarningsPeriod,
} from "@/lib/earnings"
import { getDb, type LedgerEntryDoc, type UserDoc } from "@/lib/mongodb"

export async function GET(req: Request) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const url = new URL(req.url)
  const requestedPeriod = url.searchParams.get("period")
  if (requestedPeriod !== null && !isEarningsPeriod(requestedPeriod)) {
    return NextResponse.json({ error: "Invalid period" }, { status: 400 })
  }

  const period = isEarningsPeriod(requestedPeriod) ? requestedPeriod : "1W"
  const window = createEarningsWindow(period)

  const db = await getDb()
  const [user, rows] = await Promise.all([
    db
      .collection<UserDoc>("users")
      .findOne(
        { _id: session.userId },
        { projection: { balance: 1 } }
      ),
    db
      .collection<LedgerEntryDoc>("ledger_entries")
      .aggregate<{ _id: string; total: number }>([
        {
          $match: {
            userId: session.userId,
            direction: "CREDIT",
            status: { $ne: "reversed" },
            createdAt: { $gte: window.start, $lte: window.end },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                date: "$createdAt",
                format: window.groupFormat,
                timezone: "Asia/Kolkata",
              },
            },
            total: { $sum: "$amountInr" },
          },
        },
      ])
      .toArray(),
  ])

  const series = buildEarningsSeries(window, rows)
  const payload: EarningsResponse = {
    ...series,
    balance: Number(user?.balance || 0),
  }

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  })
}
