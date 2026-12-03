"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Film,
  Play,
  Search,
  Share2,
  Target,
  Users,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import EarningsChart from "@/components/EarningsChart";
import ReferralQR from "@/components/ReferralQR";
import StreakCard from "@/components/StreakCard";
import {
  Badge,
  Button,
  Card,
  Progress,
  buttonClass,
} from "@/components/ui";
import type { EarningsPeriod, EarningsResponse } from "@/lib/earnings";
import type { StreakClaimResult } from "@/lib/streak";

interface UserProfile {
  id: string;
  username: string;
  balance: number;
  videos_watched: number;
  watch_seconds: number;
  surveys_completed: number;
  total_earned: number;
  referral_earnings: number;
  referrals_count: number;
  referred_by: string | null;
}

interface VideoItem {
  id: string;
  embed_url: string;
  duration_seconds: number;
  reward: number;
  completed: boolean;
}

const MIN_WITHDRAWAL = 50;

function formatSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [dailyUsed, setDailyUsed] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(5);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [period, setPeriod] = useState<EarningsPeriod>("1W");
  const [earnings, setEarnings] = useState<EarningsResponse | null>(null);
  const [earningsLoading, setEarningsLoading] = useState(true);
  const [earningsError, setEarningsError] = useState<string | null>(null);
  const [earningsRefresh, setEarningsRefresh] = useState(0);
  const earningsRequestId = useRef(0);
  const earningsRef = useRef<EarningsResponse | null>(null);

  const loadEarnings = useCallback(
    async (
      targetPeriod: EarningsPeriod,
      options: { silent?: boolean; signal?: AbortSignal } = {}
    ) => {
      const { silent = false, signal } = options;
      const requestId = earningsRequestId.current + 1;
      earningsRequestId.current = requestId;

      try {
        const res = await fetch(`/api/earnings?period=${targetPeriod}`, {
          signal,
          cache: "no-store",
        });
        if (signal?.aborted || requestId !== earningsRequestId.current) return;

        if (res.status === 401) {
          setEarningsLoading(false);
          router.replace("/");
          return;
        }
        if (!res.ok) throw new Error("Failed to load earnings");

        const data = (await res.json()) as EarningsResponse;
        if (signal?.aborted || requestId !== earningsRequestId.current) return;

        earningsRef.current = data;
        setEarnings(data);
        setUser((current) =>
          current ? { ...current, balance: data.balance } : current
        );
        setEarningsLoading(false);
        setEarningsError(null);
      } catch (err: unknown) {
        if (signal?.aborted || requestId !== earningsRequestId.current) return;
        if (err instanceof Error && err.name === "AbortError") return;
        if (silent && earningsRef.current) return;
        setEarningsError("Couldn't load earnings right now.");
        setEarningsLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    let active = true;

    Promise.all([
      fetch("/api/me").then((res) => (res.ok ? res.json() : { user: null })),
      fetch("/api/videos").then((res) =>
        res.ok ? res.json() : { videos: [] }
      ),
    ])
      .then(([meData, videoData]) => {
        if (!active) return;
        if (!meData.user) {
          router.replace("/");
          return;
        }
        setUser(meData.user);
        setVideos(Array.isArray(videoData.videos) ? videoData.videos : []);
        setDailyUsed(
          typeof videoData.dailyUsed === "number" ? videoData.dailyUsed : 0
        );
        setDailyLimit(
          typeof videoData.dailyLimit === "number" ? videoData.dailyLimit : 5
        );
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    const controller = new AbortController();
    const requestId = earningsRequestId.current + 1;
    earningsRequestId.current = requestId;

    fetch(`/api/earnings?period=${period}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (
          controller.signal.aborted ||
          requestId !== earningsRequestId.current
        ) {
          return null;
        }
        if (res.status === 401) {
          setEarningsLoading(false);
          router.replace("/");
          return null;
        }
        if (!res.ok) throw new Error("Failed to load earnings");
        return (await res.json()) as EarningsResponse;
      })
      .then((data) => {
        if (
          !data ||
          controller.signal.aborted ||
          requestId !== earningsRequestId.current
        ) {
          return;
        }
        earningsRef.current = data;
        setEarnings(data);
        setUser((current) =>
          current ? { ...current, balance: data.balance } : current
        );
        setEarningsLoading(false);
        setEarningsError(null);
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          requestId !== earningsRequestId.current
        ) {
          return;
        }
        if (err instanceof Error && err.name === "AbortError") return;
        setEarningsError("Couldn't load earnings right now.");
        setEarningsLoading(false);
      });

    return () => controller.abort();
  }, [period, earningsRefresh, router]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void loadEarnings(period, { silent: true });
      }
    };

    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadEarnings, period]);

  function changeEarningsPeriod(next: EarningsPeriod) {
    if (next === period) return;
    earningsRef.current = null;
    setPeriod(next);
    setEarnings(null);
    setEarningsError(null);
    setEarningsLoading(true);
  }

  function retryEarnings() {
    earningsRef.current = null;
    setEarnings(null);
    setEarningsError(null);
    setEarningsLoading(true);
    setEarningsRefresh((value) => value + 1);
  }

  const handleStreakClaimed = useCallback((result: StreakClaimResult) => {
    setUser((current) =>
      current
        ? {
            ...current,
            balance: result.newBalance,
            total_earned: Number(
              (Number(current.total_earned || 0) + result.rewardInr).toFixed(2)
            ),
          }
        : current
    );
    setEarningsRefresh((value) => value + 1);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://playhub4u.win";
  const referralLink = user ? `${siteUrl}/login?ref=${user.username}` : "";
  const shareMessage = referralLink
    ? `Complete quick surveys & app tasks on playhub4u.win and withdraw via UPI from ₹50! Join using my link: ${referralLink}`
    : "";

  async function copyReferralLink() {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function shareReferralMessage() {
    if (!referralLink) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join playhub4u",
          text: shareMessage,
          url: referralLink,
        });
        return;
      } catch {
        // fall through to WhatsApp
      }
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  if (loading || !user) {
    return (
      <AppShell loading>
        <div className="animate-pulse space-y-5">
          <div className="h-40 rounded-[1.15rem] border border-border bg-surface" />
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-72 rounded-[1.15rem] border border-border bg-surface lg:col-span-7" />
            <div className="h-72 rounded-[1.15rem] border border-border bg-surface lg:col-span-5" />
          </div>
        </div>
      </AppShell>
    );
  }

  const balance = Number(user.balance) || 0;
  const progressPct = Math.min(
    100,
    Math.round((balance / MIN_WITHDRAWAL) * 100)
  );
  const remaining = Math.max(0, MIN_WITHDRAWAL - balance);
  const recentVideos = videos.slice(0, 3);

  return (
    <AppShell
      username={user.username}
      balance={balance}
      onLogout={handleLogout}
    >
      <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-center md:justify-start">
        <Link
          href="/surveys"
          className="flex h-10 items-center gap-2 rounded-full bg-sidebar px-4 text-xs text-text-muted transition hover:text-text"
        >
          <Search className="size-3.5" />
          Search rewards and offers
        </Link>
      </div>

      <section className="grid gap-5 lg:grid-cols-12">
        <Card className="balance-glow relative overflow-hidden p-6 md:p-8 lg:col-span-7">
          <div className="relative z-10 flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs text-text-muted">Available balance</p>
                <Badge tone="success">Verified</Badge>
              </div>
              <p className="mt-4 font-display text-4xl font-semibold tabular-nums md:text-5xl">
                ₹{balance.toFixed(2)}
              </p>
              <p className="mt-3 text-xs text-text-muted">
                {remaining > 0
                  ? `₹${remaining.toFixed(2)} away from your next UPI payout`
                  : "Your balance is ready for a UPI withdrawal"}
              </p>
            </div>
            <Link
              href="/withdraw"
              className={buttonClass({
                variant: "secondary",
                className: "rounded-full",
              })}
            >
              Open wallet <ArrowRight className="size-4 -rotate-45" />
            </Link>
          </div>

          <div className="relative z-10 mt-8">
            <div className="mb-3 flex items-center justify-between text-[11px]">
              <span className="text-text-muted">
                Progress to ₹{MIN_WITHDRAWAL} minimum
              </span>
              <span className="font-semibold">{progressPct}%</span>
            </div>
            <Progress value={progressPct} />
          </div>

          <div className="relative z-10 mt-8 grid grid-cols-3 gap-3 border-t border-border pt-6">
            {[
              [
                `₹${Number(user.total_earned || balance).toFixed(2)}`,
                "Lifetime earned",
              ],
              [String(user.surveys_completed || 0), "Surveys completed"],
              [String(user.referrals_count || 0), "Friends invited"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="font-display text-base font-semibold tabular-nums md:text-lg">
                  {value}
                </p>
                <p className="mt-1 text-[9px] leading-4 text-text-dim">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="spotlight compact-spotlight relative overflow-hidden p-6 md:p-8 lg:col-span-5">
          <div className="relative z-10 flex h-full flex-col">
            <div className="flex items-center justify-between">
              <Badge tone="primary">Best earning path</Badge>
              <Target className="size-5 text-primary-soft" />
            </div>
            <h2 className="mt-7 max-w-sm font-display text-2xl font-medium leading-tight">
              One good survey can unlock your next payout.
            </h2>
            <p className="mt-3 max-w-md text-xs leading-6 text-text-muted">
              Fresh verified opportunities pay ₹10–₹150. Start with highly rated
              matches for the best completion odds.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
              <Link
                href="/surveys"
                className={buttonClass({
                  className: "rounded-full px-5",
                })}
              >
                Find surveys <ArrowRight className="size-4" />
              </Link>
              <span className="text-[10px] text-success-soft">
                55% revenue share
              </span>
            </div>
          </div>
        </Card>
      </section>

      <div className="mb-4 mt-10 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
            Earn now
          </p>
          <h2 className="mt-2 font-display text-xl font-medium">
            Recommended for you
          </h2>
        </div>
        <Link
          href="/surveys"
          className="hidden items-center gap-2 text-xs text-text-muted hover:text-text sm:flex"
        >
          View all offers <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <section className="grid gap-5 lg:grid-cols-12">
        <Card className="overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-border px-5 py-4 md:px-6">
            <div>
              <h3 className="font-display text-base font-medium">
                Top opportunities
              </h3>
              <p className="mt-1 text-[10px] text-text-dim">
                Ranked by payout and completion rate
              </p>
            </div>
            <Badge tone="success">
              <span className="size-1.5 rounded-full bg-success" /> Live
            </Badge>
          </div>
          <div className="divide-y divide-border">
            {[
              ["CP", "Shopping habits", "CPX Research", "8 min", "4.8", "₹38.50"],
              ["BL", "Streaming & entertainment", "BitLabs", "12 min", "4.6", "₹52.25"],
              ["TX", "Install, play & reach level 5", "ToroX", "20 min", "4.9", "₹95.00"],
            ].map(([mark, title, provider, time, rating, amount]) => (
              <Link
                key={title}
                href="/surveys"
                className="group flex w-full items-center gap-4 px-5 py-4 text-left transition hover:bg-white-subtle md:px-6"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-subtle text-[10px] font-semibold text-primary-soft">
                  {mark}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold">
                    {title}
                  </span>
                  <span className="mt-1 block text-[10px] text-text-dim">
                    {provider} · {time} · ★ {rating}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block font-display text-sm font-semibold text-success-soft">
                    {amount}
                  </span>
                  <span className="mt-1 block text-[9px] text-text-dim">
                    You receive
                  </span>
                </span>
                <ChevronRight className="hidden size-4 text-text-dim transition group-hover:translate-x-1 sm:block" />
              </Link>
            ))}
          </div>
          <Link
            href="/surveys"
            className="flex w-full items-center justify-center gap-2 border-t border-border py-4 text-xs font-semibold text-primary-soft hover:bg-white-subtle sm:hidden"
          >
            View all offers <ArrowRight className="size-3.5" />
          </Link>
        </Card>

        <StreakCard
          className="lg:col-span-4"
          onClaimed={handleStreakClaimed}
        />
      </section>

      <div className="mb-4 mt-10">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
          Your activity
        </p>
        <h2 className="mt-2 font-display text-xl font-medium">
          Progress at a glance
        </h2>
      </div>

      <section className="grid gap-5 lg:grid-cols-12">
        <EarningsChart
          period={period}
          onPeriodChange={changeEarningsPeriod}
          series={earnings}
          loading={earningsLoading}
          error={earningsError}
          onRetry={retryEarnings}
          className="lg:col-span-8"
        />

        <div className="space-y-5 lg:col-span-4">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border p-5">
              <div>
                <h3 className="font-display text-sm font-medium">
                  Bonus videos
                </h3>
                <p className="mt-1 text-[9px] text-text-dim">
                  {dailyUsed} of {dailyLimit} watched today
                </p>
              </div>
              <Film className="size-4 text-primary-soft" />
            </div>
            {recentVideos.length === 0 ? (
              <div className="p-5 text-center">
                <p className="text-xs text-text-muted">
                  No bonus videos queued right now.
                </p>
                <Link
                  href="/surveys"
                  className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-primary-soft"
                >
                  Browse surveys <ArrowRight className="size-3" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {recentVideos.map((video, index) => (
                  <Link
                    key={video.id}
                    href={`/watch?v=${video.id}`}
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-white-subtle"
                  >
                    <span
                      className={`grid size-8 place-items-center rounded-full ${
                        video.completed
                          ? "bg-success-subtle text-success-soft"
                          : "bg-primary text-canvas"
                      }`}
                    >
                      {video.completed ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Play className="size-3.5 fill-current" />
                      )}
                    </span>
                    <span className="flex-1">
                      <span className="block text-[11px] font-medium">
                        Video {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="block text-[9px] text-text-dim">
                        {video.completed
                          ? "Completed"
                          : formatSeconds(video.duration_seconds)}
                      </span>
                    </span>
                    <span className="font-display text-[10px] text-success-soft">
                      ₹{Number(video.reward).toFixed(2)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-primary-subtle text-primary-soft">
                  <Users className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold">Referral earnings</p>
                  <p className="text-[9px] text-text-dim">
                    10% lifetime commission
                  </p>
                </div>
              </div>
              <p className="font-display text-lg font-semibold text-success-soft">
                ₹{Number(user.referral_earnings || 0).toFixed(2)}
              </p>
            </div>
          </Card>
        </div>
      </section>

      <section className="mt-5 rounded-[1.15rem] border border-border bg-surface p-6">
        {user.referred_by ? (
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold">
              Referral program
            </h2>
            <p className="text-sm leading-6 text-text-muted">
              Your account joined via @{user.referred_by}. Complete surveys and
              offers in the Earn Hub to unlock instant UPI withdrawals at ₹50.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex-1 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-semibold">
                  Earn 10% lifetime commission on referrals
                </h2>
                <p className="max-w-xl text-xs leading-6 text-text-muted sm:text-sm">
                  Share your invite link. Every time a friend completes a
                  verified survey or offerwall task, you automatically receive{" "}
                  <strong className="text-success-soft">10% bonus</strong> in
                  your wallet — with no earning cap.
                </p>
              </div>

              <div className="grid max-w-sm grid-cols-2 gap-3">
                <div className="rounded-xl border border-border bg-canvas px-4 py-3">
                  <span className="block text-[11px] uppercase tracking-wider text-text-dim">
                    Invited friends
                  </span>
                  <span className="font-display text-lg font-bold tabular-nums">
                    {user.referrals_count || 0}
                  </span>
                </div>
                <div className="rounded-xl border border-success-border bg-success-subtle px-4 py-3">
                  <span className="block text-[11px] uppercase tracking-wider text-success-soft">
                    Commission earned
                  </span>
                  <span className="font-display text-lg font-bold tabular-nums text-success-soft">
                    ₹{Number(user.referral_earnings || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={referralLink}
                  aria-label="Referral link"
                  className="flex-1 rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-text-muted outline-none"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={copyReferralLink}
                >
                  {copied ? (
                    <>
                      <Check className="size-3.5 text-success-soft" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" />
                      Copy link
                    </>
                  )}
                </Button>
                <Button type="button" onClick={shareReferralMessage}>
                  <Share2 className="size-3.5" />
                  Share
                </Button>
              </div>
            </div>

            {referralLink && (
              <div className="flex shrink-0 flex-col items-center gap-2">
                <ReferralQR url={referralLink} size={156} />
                <span className="text-[11px] font-medium text-text-muted">
                  Scan to join
                </span>
              </div>
            )}
          </div>
        )}
      </section>
    </AppShell>
  );
}
