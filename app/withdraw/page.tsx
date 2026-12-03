"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeIndianRupee,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  LockKeyhole,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  Badge,
  Button,
  Card,
  PageTitle,
  Progress,
  TextInput,
  buttonClass,
} from "@/components/ui";
import { collectDeviceFingerprint } from "@/lib/fingerprint";

interface Withdrawal {
  id: string;
  amount: number;
  upi_id: string;
  status: string;
  created_at: string;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function WithdrawPage() {
  const router = useRouter();
  const [username, setUsername] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [minWithdrawal, setMinWithdrawal] = useState(50);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [upiId, setUpiId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/me"), fetch("/api/withdraw")])
      .then(async ([meRes, withdrawRes]) => {
        if (meRes.status === 401 || withdrawRes.status === 401) {
          router.push("/login");
          return;
        }

        const [meData, data] = await Promise.all([
          meRes.json(),
          withdrawRes.json(),
        ]);

        setUsername(meData.user?.username || null);
        setBalance(Number(data.balance) || 0);
        setMinWithdrawal(Number(data.minWithdrawal) || 50);
        setWithdrawals(Array.isArray(data.withdrawals) ? data.withdrawals : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const fp = await collectDeviceFingerprint();
      const res = await fetch("/api/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ upiId, fp }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Withdrawal failed.");
        setSubmitting(false);
        return;
      }

      setBalance(0);
      setWithdrawals((prev) => [data.withdrawal, ...prev]);
      setUpiId("");
      setSuccess("Withdrawal request submitted! Verification usually takes 24h.");
      setSubmitting(false);
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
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
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-96 rounded-[1.15rem] border border-border bg-surface" />
            <div className="h-96 rounded-[1.15rem] border border-border bg-surface" />
          </div>
        </div>
      </AppShell>
    );
  }

  const canWithdraw = balance >= minWithdrawal;
  const remaining = Math.max(0, minWithdrawal - balance);
  const progressPct = Math.min(
    100,
    Math.round((balance / Math.max(1, minWithdrawal)) * 100)
  );

  return (
    <AppShell
      username={username}
      balance={balance}
      onLogout={handleLogout}
    >
      <PageTitle
        eyebrow="UPI Wallet"
        title="Withdraw earnings"
        description="Verified earnings are paid directly to your UPI ID. Minimum withdrawal is ₹50."
        action={
          <Link
            href="/surveys"
            className={buttonClass({ variant: "secondary" })}
          >
            Earn more <ArrowRight className="size-4" />
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <Card className="overflow-hidden">
          <div className="wallet-gradient p-6 md:p-8">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-text-muted">Available balance</p>
                <p className="mt-3 font-display text-4xl font-semibold tabular-nums md:text-5xl">
                  ₹{balance.toFixed(2)}
                </p>
              </div>
              <span className="grid size-12 place-items-center rounded-2xl border border-success-border bg-success-subtle text-success-soft">
                <Wallet className="size-5" />
              </span>
            </div>
            <div className="mt-8">
              <div className="mb-2 flex justify-between text-xs">
                <span className="text-text-muted">
                  {remaining > 0
                    ? `₹${remaining.toFixed(2)} more to unlock UPI payout`
                    : "UPI payout unlocked"}
                </span>
                <span className="font-semibold">
                  ₹{balance.toFixed(2)} / ₹{minWithdrawal}
                </span>
              </div>
              <Progress value={progressPct} tone="success" />
            </div>
          </div>

          <div className="border-t border-border p-6">
            {canWithdraw ? (
              <form onSubmit={handleWithdraw} className="space-y-4">
                <TextInput
                  label="UPI ID"
                  placeholder="yourname@upi"
                  value={upiId}
                  onChange={(event) => setUpiId(event.target.value)}
                  icon={<BadgeIndianRupee className="size-4" />}
                  autoComplete="off"
                  required
                />

                {error && (
                  <p className="rounded-xl border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger-soft">
                    {error}
                  </p>
                )}

                {success && (
                  <p className="rounded-xl border border-success-border bg-success-subtle px-3.5 py-2.5 text-xs text-success-soft">
                    {success}
                  </p>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  variant="success"
                  disabled={submitting}
                >
                  {submitting
                    ? "Submitting..."
                    : `Withdraw ₹${balance.toFixed(2)} to UPI`}
                </Button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="flex gap-3 rounded-xl border border-warning-border bg-warning-subtle p-4">
                  <LockKeyhole className="size-5 shrink-0 text-warning-soft" />
                  <div>
                    <p className="text-xs font-semibold">
                      Withdrawal unlocks at ₹{minWithdrawal}
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-text-muted">
                      You need ₹{remaining.toFixed(2)} more. Complete one or two
                      matched surveys to reach the minimum.
                    </p>
                  </div>
                </div>

                <div className="opacity-55">
                  <TextInput
                    label="UPI ID"
                    placeholder="yourname@upi"
                    value=""
                    onChange={() => {}}
                    icon={<BadgeIndianRupee className="size-4" />}
                    disabled
                  />
                  <Button className="mt-4 w-full" size="lg" disabled>
                    Withdraw to UPI
                  </Button>
                </div>

                <Link
                  href="/surveys"
                  className={buttonClass({ className: "w-full" })}
                >
                  Complete surveys &amp; offers <ArrowRight className="size-4" />
                </Link>
              </div>
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border p-5">
            <div>
              <h2 className="font-display text-base font-semibold">
                Payout requests
              </h2>
              <p className="mt-1 text-[11px] text-text-dim">
                Your latest UPI withdrawals
              </p>
            </div>
            <History className="size-4 text-text-dim" />
          </div>

          {withdrawals.length === 0 ? (
            <div className="p-8 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-white-subtle text-text-dim">
                <CreditCard className="size-5" />
              </span>
              <p className="mt-4 text-sm font-medium">No payout requests yet</p>
              <p className="mt-1 text-xs text-text-muted">
                Your UPI withdrawal history will appear here after your first
                request.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {withdrawals.map((withdrawal) => {
                const isPaid =
                  withdrawal.status === "paid" || withdrawal.status === "completed";
                return (
                  <div
                    key={withdrawal.id}
                    className="flex items-center gap-3 p-4 md:p-5"
                  >
                    <span className="grid size-10 place-items-center rounded-xl bg-white-subtle text-text-muted">
                      <CreditCard className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold tabular-nums">
                        ₹{Number(withdrawal.amount).toFixed(2)}
                      </p>
                      <p className="mt-1 truncate text-[10px] text-text-dim">
                        {withdrawal.upi_id} · {formatDate(withdrawal.created_at)}
                      </p>
                    </div>
                    <Badge tone={isPaid ? "success" : "warning"}>
                      {isPaid ? (
                        <CheckCircle2 className="size-3" />
                      ) : (
                        <Clock className="size-3" />
                      )}
                      {withdrawal.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
