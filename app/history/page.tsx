"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CreditCard,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  Badge,
  Button,
  Card,
  PageTitle,
  Segmented,
  Stat,
  buttonClass,
} from "@/components/ui";

interface LedgerEntry {
  id: string;
  direction: "CREDIT" | "DEBIT";
  source: string;
  externalTxId: string;
  description: string;
  amountInr: number;
  balanceBefore: number;
  balanceAfter: number;
  status: string;
  createdAt: string;
}

interface HistorySummary {
  currentBalance: number;
  totalCredited: number;
  totalDebited: number;
  accountStatus: string;
}

const DIRECTION_FILTERS = [
  { value: "ALL" as const, label: "All" },
  { value: "CREDIT" as const, label: "Money Earned" },
  { value: "DEBIT" as const, label: "Withdrawals" },
];

function formatIstDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function HistoryPage() {
  const router = useRouter();
  const [username, setUsername] = useState<string | null>(null);
  const [summary, setSummary] = useState<HistorySummary>({
    currentBalance: 0,
    totalCredited: 0,
    totalDebited: 0,
    accountStatus: "active",
  });
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [directionFilter, setDirectionFilter] = useState<
    "ALL" | "CREDIT" | "DEBIT"
  >("ALL");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [searchFilter, setSearchFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(
    async (dir: string, src: string) => {
      const params = new URLSearchParams();
      if (dir === "CREDIT" || dir === "DEBIT") params.set("direction", dir);
      if (src !== "all") params.set("source", src);

      const [meRes, histRes] = await Promise.all([
        fetch("/api/me"),
        fetch(`/api/history?${params.toString()}`),
      ]);

      if (meRes.status === 401 || histRes.status === 401) {
        router.push("/login");
        return null;
      }

      const [meData, histData] = await Promise.all([
        meRes.json(),
        histRes.json(),
      ]);

      return { meData, histData };
    },
    [router]
  );

  useEffect(() => {
    let active = true;
    fetchHistory(directionFilter, sourceFilter)
      .then((res) => {
        if (!active || !res) return;
        setUsername(res.meData.user?.username || null);
        if (res.histData.summary) setSummary(res.histData.summary);
        setEntries(res.histData.entries || []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [directionFilter, sourceFilter, fetchHistory]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetchHistory(directionFilter, sourceFilter);
      if (res) {
        if (res.histData.summary) setSummary(res.histData.summary);
        setEntries(res.histData.entries || []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
  }

  if (loading) {
    return (
      <AppShell loading>
        <div className="animate-pulse space-y-5">
          <div className="h-16 rounded-[1.15rem] border border-border bg-surface" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((key) => (
              <div
                key={key}
                className="h-28 rounded-[1.15rem] border border-border bg-surface"
              />
            ))}
          </div>
          <div className="h-80 rounded-[1.15rem] border border-border bg-surface" />
        </div>
      </AppShell>
    );
  }

  const directionLabel =
    DIRECTION_FILTERS.find((filter) => filter.value === directionFilter)
      ?.label || "All";
  const searchQuery = searchFilter.trim().toLowerCase();
  const visibleEntries = searchQuery
    ? entries.filter((entry) =>
        [entry.description, entry.source, entry.externalTxId]
          .join(" ")
          .toLowerCase()
          .includes(searchQuery)
      )
    : entries;

  return (
    <AppShell
      username={username}
      balance={summary.currentBalance}
      onLogout={handleLogout}
    >
      <PageTitle
        eyebrow="Immutable audit trail"
        title="Transaction history"
        description="Every credit, withdrawal, and reversal — with timestamps, sources, and balance changes."
        action={
          <Button
            type="button"
            variant="secondary"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Available balance"
          value={`₹${Number(summary.currentBalance).toFixed(2)}`}
          detail="Ready after ₹50"
          icon={<Wallet className="size-4" />}
          tone="primary"
        />
        <Stat
          label="Total credited"
          value={`₹${Number(summary.totalCredited).toFixed(2)}`}
          detail="Lifetime earnings"
          icon={<TrendingUp className="size-4" />}
          tone="success"
        />
        <Stat
          label="Total withdrawn"
          value={`₹${Number(summary.totalDebited).toFixed(2)}`}
          detail="Withdrawals & reversals"
          icon={<CreditCard className="size-4" />}
          tone="warning"
        />
        <Stat
          label="Account status"
          value={
            summary.accountStatus === "active"
              ? "Verified"
              : summary.accountStatus
          }
          detail="All checks passed"
          icon={<ShieldCheck className="size-4" />}
          tone="success"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
          <Segmented
            items={DIRECTION_FILTERS.map((filter) => filter.label)}
            value={directionLabel}
            onChange={(label) => {
              const next = DIRECTION_FILTERS.find(
                (filter) => filter.label === label
              );
              if (next) setDirectionFilter(next.value);
            }}
          />
          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-56">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-dim" />
              <input
                value={searchFilter}
                onChange={(event) => setSearchFilter(event.target.value)}
                placeholder="Search reference"
                aria-label="Search transactions by reference"
                className="h-10 w-full rounded-xl border border-border bg-canvas pl-9 pr-3 text-xs outline-none focus:border-primary"
              />
            </div>
            <div className="relative">
              <Settings2 className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted" />
              <select
                aria-label="Filter by source"
                value={sourceFilter}
                onChange={(event) => setSourceFilter(event.target.value)}
                className="h-10 rounded-xl border border-border bg-canvas pl-8 pr-3 text-xs font-semibold text-text outline-none focus:border-primary"
              >
                <option value="all">Source</option>
                <option value="cpx">CPX Research</option>
                <option value="bitlabs">BitLabs</option>
                <option value="torox">ToroX Offerwall</option>
                <option value="ayet">AyeT-Studios</option>
                <option value="daily_streak">Daily Streak</option>
                <option value="referral">Referral Commission</option>
                <option value="video">Bonus Video</option>
                <option value="withdrawal">UPI Withdrawal</option>
                <option value="withdrawal_refund">Withdrawal refund</option>
                <option value="reversal">Reversal</option>
              </select>
            </div>
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="p-10 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-white-subtle text-text-dim">
              <Wallet className="size-5" />
            </span>
            <p className="mt-4 font-display text-base font-semibold">
              No ledger entries match your filter
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-text-muted">
              Every survey payout, streak bonus, referral commission, and UPI
              withdrawal appears here with exact timestamps.
            </p>
            <Link
              href="/surveys"
              className={buttonClass({ size: "sm", className: "mt-4" })}
            >
              Earn on surveys &amp; offers
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {visibleEntries.map((entry) => {
              const isCredit = entry.direction === "CREDIT";
              const reversed = entry.status === "reversed";
              return (
                <div
                  key={entry.id}
                  className="grid gap-3 p-4 transition hover:bg-white-subtle md:grid-cols-[auto_1fr_auto] md:items-center md:px-5"
                >
                  <span
                    className={`grid size-10 place-items-center rounded-xl ${
                      reversed
                        ? "bg-danger-subtle text-danger-soft"
                        : isCredit
                          ? "bg-success-subtle text-success-soft"
                          : "bg-warning-subtle text-warning-soft"
                    }`}
                  >
                    {isCredit ? (
                      <TrendingUp className="size-4" />
                    ) : (
                      <ArrowRight className="size-4 -rotate-45" />
                    )}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-xs font-semibold">
                        {entry.description}
                      </p>
                      <Badge tone={reversed ? "danger" : "neutral"}>
                        {entry.source}
                      </Badge>
                      {reversed && <Badge tone="danger">reversed</Badge>}
                    </div>
                    <p className="mt-1 truncate text-[10px] text-text-dim">
                      {formatIstDateTime(entry.createdAt)} IST · Ref:{" "}
                      {entry.externalTxId} · Balance ₹
                      {Number(entry.balanceBefore).toFixed(2)} → ₹
                      {Number(entry.balanceAfter).toFixed(2)}
                    </p>
                  </div>

                  <p
                    className={`font-display text-sm font-semibold tabular-nums ${
                      reversed
                        ? "text-danger-soft line-through"
                        : isCredit
                          ? "text-success-soft"
                          : "text-text"
                    }`}
                  >
                    {isCredit ? "+" : "−"}₹
                    {Number(entry.amountInr).toFixed(2)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
