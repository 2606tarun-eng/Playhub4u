"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Flame,
  Gift,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  Badge,
  Button,
  Card,
  PageTitle,
  Progress,
  Segmented,
  buttonClass,
} from "@/components/ui";

interface UserProfile {
  id: string;
  username: string;
  balance: number;
  surveys_completed: number;
  total_earned: number;
}

interface NativeSurvey {
  id: string;
  provider: "cpx" | "bitlabs";
  title: string;
  category: string;
  minutes: number;
  rating: number;
  rewardInr: number;
  clickUrl: string;
  isHot?: boolean;
}

interface ProviderWall {
  id: "cpx" | "bitlabs" | "torox" | "ayet";
  name: string;
  kind: "survey" | "offerwall";
  badge: string;
  description: string;
  configured: boolean;
  iframeUrl: string | null;
  envHint: string;
}

interface SurveyTransaction {
  id: string;
  provider: string;
  offer_name: string;
  task_type: string;
  user_reward_inr: number;
  status: "completed" | "reversed";
  created_at: string;
}

interface LiveFeedItem {
  id: string;
  user: string;
  provider: string;
  offerName: string;
  amountInr: number;
  createdAt: string;
}

interface StreakInfo {
  claimedToday: boolean;
  currentStreak: number;
  nextStreakDay: number;
  nextReward: number;
  rewards: number[];
}

const SAMPLE_SURVEYS: NativeSurvey[] = [
  {
    id: "sample-1",
    provider: "cpx",
    title: "Your shopping habits",
    category: "Consumer",
    minutes: 8,
    rating: 4.8,
    rewardInr: 38.5,
    clickUrl: "#preview",
    isHot: true,
  },
  {
    id: "sample-2",
    provider: "bitlabs",
    title: "Streaming & entertainment",
    category: "Lifestyle",
    minutes: 12,
    rating: 4.6,
    rewardInr: 52.25,
    clickUrl: "#preview",
  },
  {
    id: "sample-3",
    provider: "cpx",
    title: "Quick brand pulse",
    category: "Brands",
    minutes: 5,
    rating: 4.9,
    rewardInr: 21.0,
    clickUrl: "#preview",
  },
];

type TabId = "cards" | "cpx" | "bitlabs" | "offerwalls";

export default function SurveysPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [walls, setWalls] = useState<ProviderWall[]>([]);
  const [nativeSurveys, setNativeSurveys] = useState<NativeSurvey[]>([]);
  const [history, setHistory] = useState<SurveyTransaction[]>([]);
  const [liveFeed, setLiveFeed] = useState<LiveFeedItem[]>([]);
  const [streak, setStreak] = useState<StreakInfo | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>("cards");
  const [selectedOfferwall, setSelectedOfferwall] = useState<"torox" | "ayet">(
    "torox"
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [claimingStreak, setClaimingStreak] = useState(false);
  const [streakMessage, setStreakMessage] = useState("");

  const fetchSurveyPayload = useCallback(async () => {
    const [meRes, surveysRes] = await Promise.all([
      fetch("/api/me"),
      fetch("/api/surveys"),
    ]);

    if (meRes.status === 401 || surveysRes.status === 401) {
      router.push("/login");
      return null;
    }

    const [meData, surveysData] = await Promise.all([
      meRes.json(),
      surveysRes.json(),
    ]);

    return { meData, surveysData };
  }, [router]);

  const applyPayload = useCallback(
    (
      payload: {
        meData: { user?: UserProfile | null };
        surveysData: {
          walls?: ProviderWall[];
          nativeSurveys?: NativeSurvey[];
          liveProviders?: string[];
          history?: SurveyTransaction[];
          liveFeed?: LiveFeedItem[];
          streak?: StreakInfo | null;
        };
      } | null
    ) => {
      if (!payload) return;
      setUser(payload.meData.user || null);
      setWalls(payload.surveysData.walls || []);
      setNativeSurveys(payload.surveysData.nativeSurveys || []);
      setHistory(payload.surveysData.history || []);
      setLiveFeed(payload.surveysData.liveFeed || []);
      setStreak(payload.surveysData.streak || null);
    },
    []
  );

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        const payload = await fetchSurveyPayload();
        applyPayload(payload);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [applyPayload, fetchSurveyPayload]
  );

  useEffect(() => {
    let active = true;
    fetchSurveyPayload()
      .then((payload) => {
        if (!active) return;
        applyPayload(payload);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyPayload, fetchSurveyPayload]);

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
  }

  async function handleClaimStreak() {
    if (!streak || streak.claimedToday || claimingStreak) return;
    setClaimingStreak(true);
    setStreakMessage("");

    try {
      const res = await fetch("/api/streak", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setStreakMessage(data.error || "Could not claim bonus.");
      } else {
        setStreakMessage(
          `Claimed Day ${data.streakDay} bonus (+₹${Number(data.rewardInr).toFixed(2)})!`
        );
        await loadData(true);
      }
    } catch {
      setStreakMessage("Network error claiming bonus.");
    } finally {
      setClaimingStreak(false);
    }
  }

  if (loading) {
    return (
      <AppShell loading>
        <div className="animate-pulse space-y-5">
          <div className="h-16 rounded-[1.15rem] border border-border bg-surface" />
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-56 rounded-[1.15rem] border border-border bg-surface lg:col-span-7" />
            <div className="h-56 rounded-[1.15rem] border border-border bg-surface lg:col-span-5" />
          </div>
          <div className="h-72 rounded-[1.15rem] border border-border bg-surface" />
        </div>
      </AppShell>
    );
  }

  const cpxWall = walls.find((wall) => wall.id === "cpx");
  const bitlabsWall = walls.find((wall) => wall.id === "bitlabs");
  const offerwalls = walls.filter((wall) => wall.kind === "offerwall");
  const activeOfferwall =
    offerwalls.find((wall) => wall.id === selectedOfferwall) || offerwalls[0];

  const displayedSurveys =
    nativeSurveys.length > 0 ? nativeSurveys : SAMPLE_SURVEYS;

  const minWithdrawal = 50;
  const balance = Number(user?.balance || 0);
  const progressPct = Math.min(
    100,
    Math.round((balance / minWithdrawal) * 100)
  );
  const remaining = Math.max(0, minWithdrawal - balance);

  const tabItems: { id: TabId; label: string }[] = [
    { id: "cards", label: "Quick Surveys" },
    { id: "cpx", label: "CPX Research" },
    { id: "bitlabs", label: "BitLabs" },
    { id: "offerwalls", label: "App Offerwalls" },
  ];
  const activeTabLabel =
    tabItems.find((tab) => tab.id === activeTab)?.label ?? "Quick Surveys";

  return (
    <AppShell
      username={user?.username}
      balance={user?.balance}
      onLogout={handleLogout}
    >
      <PageTitle
        eyebrow="Primary earning hub"
        title="Surveys & Offers"
        description="Choose verified opportunities from trusted partners. You keep 55% of provider revenue."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => loadData(true)}
              disabled={refreshing}
            >
              <RefreshCw
                className={`size-4 ${refreshing ? "animate-spin" : ""}`}
              />
              {refreshing ? "Refreshing" : "Refresh"}
            </Button>
            <Link
              href="/withdraw"
              className={buttonClass({ variant: "secondary" })}
            >
              <Wallet className="size-4" /> ₹{balance.toFixed(2)}
            </Link>
          </div>
        }
      />

      <div className="mb-5 flex items-center gap-3 overflow-hidden rounded-full border border-primary-border bg-primary-subtle px-4 py-2.5 text-[10px] text-primary-soft">
        <span className="flex shrink-0 items-center gap-2 font-semibold">
          <span className="size-1.5 rounded-full bg-primary" /> Live activity
        </span>
        <div className="marquee flex w-max items-center gap-8 whitespace-nowrap text-text-muted">
          {[1, 2].map((group) => (
            <div key={group} className="flex items-center gap-8">
              {liveFeed.length === 0 ? (
                <>
                  <span>Priya earned ₹44 · CPX</span>
                  <span>Rohan earned ₹82.50 · ToroX</span>
                  <span>Sana earned ₹31.25 · BitLabs</span>
                </>
              ) : (
                liveFeed.map((item) => (
                  <span key={`${item.id}-${group}`}>
                    {item.user} earned ₹{Number(item.amountInr).toFixed(2)} ·{" "}
                    {item.provider}
                  </span>
                ))
              )}
            </div>
          ))}
        </div>
      </div>

      <section className="grid gap-5 lg:grid-cols-12">
        <Card className="balance-glow relative overflow-hidden p-6 md:p-8 lg:col-span-7">
          <div className="relative z-10 flex h-full flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Badge tone="primary">Your next goal</Badge>
                <h2 className="mt-5 font-display text-2xl font-medium md:text-3xl">
                  {remaining > 0
                    ? `Earn ₹${remaining.toFixed(2)} to unlock UPI withdrawal`
                    : "UPI withdrawal is unlocked"}
                </h2>
                <p className="mt-3 max-w-lg text-xs leading-6 text-text-muted">
                  {remaining > 0
                    ? `One short matched survey could take your balance past the ₹${minWithdrawal} minimum.`
                    : `Your balance is above the ₹${minWithdrawal} minimum — open the wallet to request a payout.`}
                </p>
              </div>
              <span className="hidden size-12 place-items-center rounded-full bg-primary-subtle text-primary-soft sm:grid">
                <Target className="size-5" />
              </span>
            </div>
            <div className="mt-8">
              <div className="mb-3 flex justify-between text-[11px]">
                <span className="text-text-muted">
                  ₹{balance.toFixed(2)} of ₹{minWithdrawal} earned
                </span>
                <span className="font-semibold">{progressPct}%</span>
              </div>
              <Progress value={progressPct} />
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("cards")}
                className={buttonClass({ className: "rounded-full px-5" })}
              >
                Start best match <ArrowRight className="size-4" />
              </button>
              <span className="text-[10px] text-text-dim">
                {displayedSurveys[0]?.minutes ?? 8} min · ₹
                {(displayedSurveys[0]?.rewardInr ?? 38.5).toFixed(2)} estimated
                payout
              </span>
            </div>
          </div>
        </Card>

        {streak ? (
          <Card className="p-6 lg:col-span-5">
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-full bg-warning-subtle text-warning-soft">
                <Flame className="size-5" />
              </span>
              <Badge tone={streak.claimedToday ? "success" : "warning"}>
                {streak.claimedToday
                  ? "Claimed today"
                  : `${streak.currentStreak} day streak`}
              </Badge>
            </div>
            <h2 className="mt-5 font-display text-lg font-medium">
              {streak.claimedToday
                ? "Streak secured"
                : `Your ₹${streak.nextReward.toFixed(2)} check-in is ready`}
            </h2>
            <p className="mt-2 text-xs leading-5 text-text-muted">
              Keep checking in to reach the ₹3.00 reward on day seven.
            </p>
            <div className="mt-6 grid grid-cols-7 gap-1.5">
              {streak.rewards.map((reward, index) => {
                const day = index + 1;
                const complete = day <= streak.currentStreak;
                const current =
                  !streak.claimedToday && day === streak.nextStreakDay;
                return (
                  <div key={day} className="text-center">
                    <span
                      className={`mx-auto grid aspect-square w-full max-w-9 place-items-center rounded-lg border text-[9px] font-semibold ${
                        complete
                          ? "border-success-border bg-success-subtle text-success-soft"
                          : current
                            ? "border-warning-border bg-warning-subtle text-warning-soft"
                            : "border-border bg-panel text-text-dim"
                      }`}
                    >
                      {complete ? (
                        <Check className="size-3" />
                      ) : (
                        day
                      )}
                    </span>
                    <span className="mt-1.5 block text-[8px] text-text-dim">
                      ₹{Number(reward).toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
            <Button
              type="button"
              variant={streak.claimedToday ? "secondary" : "primary"}
              className="mt-6 w-full rounded-full"
              disabled={streak.claimedToday || claimingStreak}
              onClick={handleClaimStreak}
            >
              {streak.claimedToday ? (
                <Check className="size-4" />
              ) : (
                <Gift className="size-4" />
              )}
              {streak.claimedToday
                ? "Reward added"
                : claimingStreak
                  ? "Claiming..."
                  : `Claim ₹${streak.nextReward.toFixed(2)}`}
            </Button>
            {streakMessage && (
              <p className="mt-3 rounded-xl border border-success-border bg-success-subtle px-3.5 py-2 text-xs font-medium text-success-soft">
                {streakMessage}
              </p>
            )}
          </Card>
        ) : (
          <Card className="p-6 lg:col-span-5">
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-full bg-warning-subtle text-warning-soft">
                <Flame className="size-5" />
              </span>
              <Badge tone="warning">Daily bonus</Badge>
            </div>
            <h2 className="mt-5 font-display text-lg font-medium">
              Daily check-in bonus
            </h2>
            <p className="mt-2 text-xs leading-5 text-text-muted">
              Check-in rewards are loading with your survey profile. Refresh to
              try again.
            </p>
            <Button
              type="button"
              variant="secondary"
              className="mt-6 w-full rounded-full"
              onClick={() => loadData(true)}
              disabled={refreshing}
            >
              <RefreshCw className="size-4" /> Refresh check-in
            </Button>
          </Card>
        )}
      </section>

      <section className="mt-10">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-soft">
              Explore opportunities
            </p>
            <h2 className="mt-2 font-display text-xl font-medium">
              Choose how you want to earn
            </h2>
          </div>
          <Segmented
            items={tabItems.map((tab) => tab.label)}
            value={activeTabLabel}
            onChange={(label) =>
              setActiveTab(
                tabItems.find((tab) => tab.label === label)?.id ?? "cards"
              )
            }
          />
        </div>

        {activeTab === "cards" && (
          <div className="space-y-5">
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
                <div>
                  <h3 className="font-display text-base font-medium">
                    Best matches for you
                  </h3>
                  <p className="mt-1 text-[10px] text-text-dim">
                    Ranked by qualification chance, payout, and time
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">
                    <ShieldCheck className="size-3" /> Verified only
                  </Badge>
                  <button
                    type="button"
                    className="grid size-8 place-items-center rounded-full border border-border text-text-muted hover:text-text"
                    aria-label="Survey preferences"
                  >
                    <Settings2 className="size-3.5" />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-border">
                {displayedSurveys.map((survey, index) => {
                  const isSample = survey.clickUrl === "#preview";
                  return (
                    <div
                      key={survey.id}
                      className="group grid gap-4 px-5 py-5 transition hover:bg-white-subtle md:grid-cols-[auto_1fr_auto] md:items-center md:px-6"
                    >
                      <span
                        className={`grid size-11 place-items-center rounded-full ${
                          index === 0
                            ? "bg-primary text-canvas"
                            : "bg-primary-subtle text-primary-soft"
                        }`}
                      >
                        {index === 0 ? (
                          <Sparkles className="size-4" />
                        ) : (
                          <FileText className="size-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold">
                            {survey.title}
                          </h4>
                          {survey.isHot && (
                            <Badge tone="primary">Best match</Badge>
                          )}
                          {isSample && <Badge tone="neutral">Preview</Badge>}
                        </div>
                        <p className="mt-1 text-[10px] text-text-dim">
                          {survey.provider === "cpx"
                            ? "CPX Research"
                            : "BitLabs"}{" "}
                          · {survey.category}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-4 text-[10px] text-text-muted">
                          <span className="flex items-center gap-1.5">
                            <Clock className="size-3" /> {survey.minutes} min
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Star className="size-3 fill-primary text-primary" />{" "}
                            {survey.rating.toFixed(1)} rating
                          </span>
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck className="size-3" /> Verified credit
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-5 md:justify-end">
                        <div className="md:text-right">
                          <p className="font-display text-lg font-semibold text-success-soft">
                            ₹{survey.rewardInr.toFixed(2)}
                          </p>
                          <p className="mt-1 text-[9px] text-text-dim">
                            You receive
                          </p>
                        </div>
                        {isSample ? (
                          <Button size="sm" variant="secondary" disabled>
                            Sample
                          </Button>
                        ) : (
                          <Link
                            href={survey.clickUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={buttonClass({
                              size: "sm",
                              variant: index === 0 ? "primary" : "secondary",
                              className: "rounded-full",
                            })}
                          >
                            Start <ArrowRight className="size-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}

        {(activeTab === "cpx" || activeTab === "bitlabs") && (
          <ProviderIframePanel
            wall={activeTab === "cpx" ? cpxWall : bitlabsWall}
          />
        )}

        {activeTab === "offerwalls" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {offerwalls.map((wall) => (
                <button
                  key={wall.id}
                  type="button"
                  onClick={() =>
                    setSelectedOfferwall(wall.id as "torox" | "ayet")
                  }
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    activeOfferwall?.id === wall.id
                      ? "bg-primary text-canvas"
                      : "border border-border bg-surface text-text-muted hover:text-text"
                  }`}
                >
                  {wall.name} ({wall.badge})
                </button>
              ))}
            </div>
            <ProviderIframePanel wall={activeOfferwall} />
          </div>
        )}
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-12">
        <Card className="p-5 md:p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-medium">
                Recent earnings
              </h3>
              <p className="mt-1 text-[10px] text-text-dim">
                Latest verified credits
              </p>
            </div>
            <Link
              href="/history"
              className="text-[10px] text-primary-soft hover:underline"
            >
              View history
            </Link>
          </div>
          {history.length === 0 ? (
            <p className="mt-5 rounded-xl border border-border bg-panel p-4 text-xs text-text-muted">
              No completed surveys or bonuses yet. Claim your daily check-in or
              start a survey above.
            </p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {history.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-panel p-3.5"
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full ${
                      entry.status === "reversed"
                        ? "bg-danger-subtle text-danger-soft"
                        : "bg-success-subtle text-success-soft"
                    }`}
                  >
                    <TrendingUp className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">
                      {entry.offer_name}
                    </p>
                    <p className="mt-1 truncate text-[9px] text-text-dim">
                      {entry.provider} · {entry.task_type}
                    </p>
                  </div>
                  <span
                    className={`font-display text-xs font-semibold ${
                      entry.status === "reversed"
                        ? "text-danger-soft line-through"
                        : "text-success-soft"
                    }`}
                  >
                    {entry.status === "reversed" ? "-" : "+"}₹
                    {Number(entry.user_reward_inr).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 md:p-6 lg:col-span-5">
          <div className="flex gap-3">
            <ShieldCheck className="size-5 shrink-0 text-primary-soft" />
            <div>
              <h3 className="font-display text-base font-medium">
                Complete with confidence
              </h3>
              <p className="mt-2 text-xs leading-6 text-text-muted">
                Answer honestly and avoid rushing. Verified partner credits
                appear automatically, while any reversal remains visible in your
                audit history.
              </p>
            </div>
          </div>
        </Card>
      </section>
    </AppShell>
  );
}

function ProviderIframePanel({ wall }: { wall?: ProviderWall }) {
  if (!wall) return null;

  if (!wall.configured || !wall.iframeUrl) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-primary-subtle text-primary-soft">
              <ExternalLink className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">{wall.name}</p>
              <p className="mt-1 text-[10px] text-text-dim">
                Secure partner offerwall
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" className="rounded-full" disabled>
            Open fullscreen <ExternalLink className="size-3.5" />
          </Button>
        </div>
        <div className="grid min-h-96 place-items-center bg-panel p-8 text-center">
          <div className="max-w-sm">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-warning-subtle text-warning-soft">
              <Settings2 className="size-6" />
            </span>
            <h3 className="mt-5 font-display text-lg font-medium">
              Provider preview
            </h3>
            <p className="mt-2 text-xs leading-6 text-text-muted">
              This is the polished unconfigured state. Once the provider key is
              added, the secure offerwall loads inside this panel.
            </p>
            <Badge tone="warning" className="mt-5">
              Configuration required
            </Badge>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <div>
          <h3 className="font-display text-sm font-semibold">{wall.name}</h3>
          <p className="text-[11px] text-text-muted">{wall.badge}</p>
        </div>
        <Link
          href={wall.iframeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass({
            variant: "secondary",
            size: "sm",
            className: "rounded-full",
          })}
        >
          Open fullscreen <ExternalLink className="size-3.5" />
        </Link>
      </div>
      <iframe
        src={wall.iframeUrl}
        title={wall.name}
        className="h-[640px] w-full bg-canvas"
        allow="clipboard-write"
      />
    </Card>
  );
}
