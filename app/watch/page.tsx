"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  Eye,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  Play,
  Target,
  Trophy,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import VastPlayer from "@/components/VastPlayer";
import {
  Badge,
  Button,
  Card,
  PageTitle,
  Progress,
  buttonClass,
} from "@/components/ui";

interface VideoItem {
  id: string;
  embed_url: string;
  duration_seconds: number;
  reward: number;
  completed: boolean;
}

function buildEmbedUrl(rawUrl: string, origin?: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.hostname.includes("youtube.com") ||
      parsed.hostname.includes("youtu.be")
    ) {
      let videoId = "";
      if (parsed.hostname.includes("youtu.be")) {
        videoId = parsed.pathname.slice(1).split("/")[0];
      } else if (parsed.pathname.includes("/embed/")) {
        videoId = parsed.pathname.split("/embed/")[1]?.split("/")[0] || "";
      } else {
        videoId = parsed.searchParams.get("v") || "";
      }

      if (
        videoId &&
        !parsed.searchParams.has("autoplay") &&
        !parsed.searchParams.has("rel")
      ) {
        const params = new URLSearchParams({
          autoplay: "0",
          rel: "0",
          modestbranding: "1",
          iv_load_policy: "3",
          fs: "0",
          playsinline: "1",
          enablejsapi: "1",
        });
        if (origin) {
          params.set("origin", origin);
        }
        return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
      }
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function WatchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedIdParam = searchParams.get("v");

  const [username, setUsername] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [dailyUsed, setDailyUsed] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(5);

  const [watchedSeconds, setWatchedSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [dailyCapReached, setDailyCapReached] = useState(false);

  // Non-incentivized VAST pre-roll state
  const [activeVastUrl, setActiveVastUrl] = useState<string | null>(null);
  const [loadingVast, setLoadingVast] = useState(false);
  const [clientOrigin, setClientOrigin] = useState("");
  const [isVideoMuted, setIsVideoMuted] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const sessionStartedForRef = useRef<string | null>(null);
  const claimTriggeredForRef = useRef<string | null>(null);
  const isPlayingRef = useRef(false);
  const ytPlayingRef = useRef(false);
  const autoplayFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentVideo = videos[currentIdx] ?? null;

  const sendPlayerCommand = useCallback((func: string) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args: [] }),
        "*"
      );
    } catch {
      // Ignore cross-origin frame postMessage failures
    }
  }, []);

  const clearAutoplayFallback = useCallback(() => {
    if (autoplayFallbackRef.current) {
      clearTimeout(autoplayFallbackRef.current);
      autoplayFallbackRef.current = null;
    }
  }, []);

  const pauseVideoPlayer = useCallback(() => {
    clearAutoplayFallback();
    isPlayingRef.current = false;
    ytPlayingRef.current = false;
    setIsPlaying(false);
    sendPlayerCommand("pauseVideo");
  }, [clearAutoplayFallback, sendPlayerCommand]);

  const handleLogout = useCallback(async () => {
    try {
      await fetch("/api/auth", { method: "DELETE" });
    } catch {
      // Redirect even if network call fails
    }
    router.push("/login");
  }, [router]);

  // Initial load: auth check + videos + daily quota
  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const meRes = await fetch("/api/me");
        if (!active) return;

        if (meRes.status === 401) {
          router.push("/login");
          return;
        }

        if (meRes.ok) {
          setClientOrigin(window.location.origin);
          const meData = await meRes.json();
          if (meData?.user) {
            setUsername(meData.user.username ?? null);
            setBalance(
              typeof meData.user.balance === "number" ? meData.user.balance : 0
            );
          }
        }

        const vidRes = await fetch("/api/videos");
        if (!active) return;

        if (vidRes.ok) {
          const data = await vidRes.json();
          const list: VideoItem[] = Array.isArray(data.videos)
            ? data.videos
            : [];
          setVideos(list);

          const used = typeof data.dailyUsed === "number" ? data.dailyUsed : 0;
          const limit = typeof data.dailyLimit === "number" ? data.dailyLimit : 5;
          setDailyUsed(used);
          setDailyLimit(limit);
          setDailyCapReached(limit > 0 && used >= limit);

          if (selectedIdParam && list.length > 0) {
            const foundIdx = list.findIndex((video) => video.id === selectedIdParam);
            if (foundIdx >= 0) {
              setCurrentIdx(foundIdx);
            }
          }
        }
      } catch {
        if (active) {
          setErrorMsg("Unable to load videos right now. Please refresh.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [router, selectedIdParam]);

  // Tab visibility / page hide anti-cheat pause
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        pauseVideoPlayer();
      }
    };
    const onPageHide = () => {
      pauseVideoPlayer();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [pauseVideoPlayer]);

  // Track YouTube player state events + cleanup fallback timer
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        !event.origin.includes("youtube-nocookie.com") &&
        !event.origin.includes("youtube.com")
      ) {
        return;
      }
      if (typeof event.data !== "string") return;
      try {
        const parsed = JSON.parse(event.data);
        const state =
          parsed?.event === "onStateChange"
            ? parsed.info
            : parsed?.info?.playerState;
        if (state === 1) {
          ytPlayingRef.current = true;
          clearAutoplayFallback();
        } else if (state === 2 || state === 0) {
          ytPlayingRef.current = false;
        }
      } catch {
        // Ignore non-JSON postMessage frames
      }
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      clearAutoplayFallback();
    };
  }, [clearAutoplayFallback]);

  // Track fullscreen changes
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!playerContainerRef.current) return;
    if (!document.fullscreenElement) {
      playerContainerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const selectVideo = useCallback(
    (idx: number) => {
      clearAutoplayFallback();
      isPlayingRef.current = false;
      ytPlayingRef.current = false;
      setCurrentIdx(idx);
      setWatchedSeconds(0);
      setIsPlaying(false);
      setIsVideoMuted(false);
      setStatusMsg("");
      setErrorMsg("");
      setActiveVastUrl(null);
      setLoadingVast(false);
      sessionStartedForRef.current = null;
      claimTriggeredForRef.current = null;
    },
    [clearAutoplayFallback]
  );

  const pingWatchSessionStart = useCallback(async (videoId: string) => {
    if (sessionStartedForRef.current === videoId) return;
    sessionStartedForRef.current = videoId;

    try {
      const res = await fetch("/api/watch/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId, watchedSeconds: 0 }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        if (res.status === 429 || errData?.dailyCapReached) {
          setDailyCapReached(true);
        }
        if (errData?.error) {
          setErrorMsg(errData.error);
        }
      }
    } catch {
      // Non-fatal; completion endpoint will still be invoked at the end
    }
  }, []);

  const claimReward = useCallback(
    async (videoId: string, seconds: number) => {
      if (claimTriggeredForRef.current === videoId) return;
      claimTriggeredForRef.current = videoId;
      setClaiming(true);
      setErrorMsg("");

      try {
        const res = await fetch("/api/watch/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoId, watchedSeconds: seconds }),
        });

        const data = await res.json().catch(() => null);

        if (!res.ok) {
          if (res.status === 429 || data?.dailyCapReached) {
            setDailyCapReached(true);
            setDailyUsed(dailyLimit);
          }
          setErrorMsg(data?.error || "Could not credit this watch session.");
          return;
        }

        if (typeof data?.dailyUsed === "number") {
          setDailyUsed(data.dailyUsed);
        }
        if (typeof data?.dailyLimit === "number") {
          setDailyLimit(data.dailyLimit);
        }
        if (
          typeof data?.dailyUsed === "number" &&
          typeof data?.dailyLimit === "number" &&
          data.dailyUsed >= data.dailyLimit
        ) {
          setDailyCapReached(true);
        }

        if (data?.completed) {
          const earned = typeof data.earned === "number" ? data.earned : 0;
          if (typeof data.newBalance === "number") {
            setBalance(data.newBalance);
          }
          setStatusMsg(
            earned > 0
              ? `Video verified! +₹${earned.toFixed(2)} credited to your wallet.`
              : "Video marked as watched."
          );
          setVideos((prev) =>
            prev.map((video) =>
              video.id === videoId ? { ...video, completed: true } : video
            )
          );
        } else {
          setStatusMsg(
            data?.error || "Keep watching until the timer finishes to claim."
          );
        }
      } catch {
        setErrorMsg("Network error while verifying watch completion.");
      } finally {
        setClaiming(false);
      }
    },
    [dailyLimit]
  );

  const handleIframeLoad = useCallback(() => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(JSON.stringify({ event: "listening", id: 1 }), "*");
      win.postMessage(
        JSON.stringify({
          event: "command",
          func: "addEventListener",
          args: ["onStateChange"],
        }),
        "*"
      );
    } catch {
      // Ignore cross-origin frame errors
    }
  }, []);

  const handleUnmuteVideo = useCallback(() => {
    sendPlayerCommand("unMute");
    sendPlayerCommand("playVideo");
    setIsVideoMuted(false);
  }, [sendPlayerCommand]);

  const startMainContentPlayback = useCallback(() => {
    clearAutoplayFallback();
    isPlayingRef.current = true;
    ytPlayingRef.current = false;
    setIsPlaying(true);
    sendPlayerCommand("playVideo");

    // If async pre-roll delay caused browser autoplay policy to block unmuted play,
    // automatically retry muted playback so the video never stays trapped on a black frame.
    autoplayFallbackRef.current = setTimeout(() => {
      if (isPlayingRef.current && !ytPlayingRef.current) {
        sendPlayerCommand("mute");
        sendPlayerCommand("playVideo");
        setIsVideoMuted(true);
      }
    }, 700);

    if (currentVideo && !currentVideo.completed && !dailyCapReached) {
      void pingWatchSessionStart(currentVideo.id);
    }
  }, [
    clearAutoplayFallback,
    sendPlayerCommand,
    currentVideo,
    dailyCapReached,
    pingWatchSessionStart,
  ]);

  const togglePlayPause = useCallback(async () => {
    if (isPlaying) {
      pauseVideoPlayer();
      return;
    }

    if (!currentVideo) return;
    setErrorMsg("");

    if (watchedSeconds === 0 && !activeVastUrl && !loadingVast) {
      setLoadingVast(true);
      try {
        const res = await fetch("/api/watch/vast", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.enabled && data.vastUrl) {
            setActiveVastUrl(data.vastUrl);
            setLoadingVast(false);
            return;
          }
        }
      } catch {
        // Proceed straight to content if VAST config request fails
      }
      setLoadingVast(false);
    }

    startMainContentPlayback();
  }, [
    isPlaying,
    currentVideo,
    watchedSeconds,
    activeVastUrl,
    loadingVast,
    pauseVideoPlayer,
    startMainContentPlayback,
  ]);

  // 1-second active watch timer
  useEffect(() => {
    if (!isPlaying || !currentVideo || currentVideo.completed || activeVastUrl) {
      return;
    }

    const targetSeconds = currentVideo.duration_seconds;
    const timer = window.setInterval(() => {
      setWatchedSeconds((prev) => {
        const next = prev + 1;
        if (next >= targetSeconds) {
          window.clearInterval(timer);
          pauseVideoPlayer();
          if (!dailyCapReached) {
            void claimReward(currentVideo.id, targetSeconds);
          } else {
            setVideos((list) =>
              list.map((video) =>
                video.id === currentVideo.id
                  ? { ...video, completed: true }
                  : video
              )
            );
            setErrorMsg(
              `Daily paid video limit (${dailyLimit}/${dailyLimit}) reached. Try Paid Surveys for higher earnings!`
            );
          }
          return targetSeconds;
        }
        return next;
      });
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [
    isPlaying,
    currentVideo,
    activeVastUrl,
    dailyCapReached,
    dailyLimit,
    pauseVideoPlayer,
    claimReward,
  ]);

  const quotaPct =
    dailyLimit > 0
      ? Math.min(100, Math.round((dailyUsed / dailyLimit) * 100))
      : 0;

  if (loading) {
    return (
      <AppShell loading>
        <div className="grid animate-pulse gap-5 xl:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            <div className="aspect-video rounded-[1.15rem] border border-border bg-surface" />
            <div className="h-36 rounded-[1.15rem] border border-border bg-surface" />
          </div>
          <div className="space-y-5">
            <div className="h-36 rounded-[1.15rem] border border-border bg-surface" />
            <div className="h-64 rounded-[1.15rem] border border-border bg-surface" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (videos.length === 0 || !currentVideo) {
    return (
      <AppShell
        username={username}
        balance={balance}
        onLogout={handleLogout}
      >
        <Card className="mx-auto max-w-md p-8 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-xl bg-primary-subtle text-primary-soft">
            <Eye className="size-6" />
          </div>
          <h1 className="mt-4 font-display text-lg font-semibold">
            No bonus videos available right now
          </h1>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Check back soon for new curated videos, or complete paid surveys and
            app offers for much higher payouts.
          </p>
          <Link
            href="/surveys"
            className={buttonClass({ size: "lg", className: "mt-6 w-full" })}
          >
            Open Surveys &amp; Offers
          </Link>
        </Card>
      </AppShell>
    );
  }

  const progress = Math.min(
    100,
    Math.round(
      (watchedSeconds / Math.max(1, currentVideo.duration_seconds)) * 100
    )
  );

  return (
    <AppShell
      username={username}
      balance={balance}
      onLogout={handleLogout}
    >
      <PageTitle
        eyebrow="Secondary rewards"
        title="Video Hub"
        description="Watch verified bonus videos while you have time. Daily paid cap resets at 00:00 UTC."
        action={
          <Link
            href="/surveys"
            className={buttonClass({ variant: "secondary" })}
          >
            <Target className="size-4" /> Higher payouts
          </Link>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div
              ref={playerContainerRef}
              className="video-stage relative aspect-video w-full overflow-hidden bg-black"
            >
              <div className="hero-grid pointer-events-none absolute inset-0 opacity-20" />
              <iframe
                ref={iframeRef}
                key={currentVideo.id}
                src={buildEmbedUrl(currentVideo.embed_url, clientOrigin)}
                onLoad={handleIframeLoad}
                title={`Featured Video #${currentIdx + 1}`}
                allow="autoplay; encrypted-media; picture-in-picture"
                className="pointer-events-none absolute inset-0 h-full w-full select-none"
              />

              {activeVastUrl && (
                <div className="absolute inset-0 z-20">
                  <VastPlayer
                    vastUrl={activeVastUrl}
                    onFinish={() => {
                      setActiveVastUrl(null);
                      startMainContentPlayback();
                    }}
                  />
                </div>
              )}

              {!isPlaying &&
                !activeVastUrl &&
                !currentVideo.completed &&
                !statusMsg && (
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    disabled={loadingVast}
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/55 backdrop-blur-[2px] transition-colors hover:bg-black/45"
                  >
                    <div className="grid size-16 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur transition hover:scale-105 hover:bg-white/15">
                      {loadingVast ? (
                        <LoaderCircle className="size-6 animate-spin" />
                      ) : (
                        <Play className="ml-1 size-6 fill-current" />
                      )}
                    </div>
                    <div className="px-4 text-center">
                      <p className="text-sm font-semibold text-white">
                        {loadingVast
                          ? "Preparing player..."
                          : watchedSeconds > 0
                            ? "Video paused — click to resume"
                            : `Start video #${currentIdx + 1}`}
                      </p>
                      <p className="mt-0.5 text-xs text-white/70">
                        {formatSeconds(currentVideo.duration_seconds)} watch
                        time
                        {!dailyCapReached
                          ? ` • +₹${currentVideo.reward.toFixed(2)} bonus on completion`
                          : " • Daily paid limit reached"}
                      </p>
                    </div>
                  </button>
                )}

              <Badge className="absolute left-4 top-4 z-30" tone="neutral">
                Sponsor pre-roll · Ad
              </Badge>

              <span className="absolute bottom-4 right-4 z-10 rounded-lg bg-black/60 px-2 py-1 text-[10px] text-white">
                {formatSeconds(watchedSeconds)} /{" "}
                {formatSeconds(currentVideo.duration_seconds)}
              </span>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-semibold">
                    Bonus Video {String(currentIdx + 1).padStart(2, "0")}
                  </h2>
                  {currentVideo.completed ? (
                    <Badge tone="success">
                      <Check className="size-3" /> Completed
                    </Badge>
                  ) : isPlaying && !activeVastUrl ? (
                    <Badge tone="success">
                      <span className="size-1.5 rounded-full bg-success" />
                      Timer active
                    </Badge>
                  ) : (
                    <Badge tone="warning">Paused</Badge>
                  )}
                  {isPlaying && isVideoMuted && !activeVastUrl && (
                    <button
                      type="button"
                      onClick={handleUnmuteVideo}
                      className="rounded-full border border-primary-border bg-primary-subtle px-2.5 py-1 text-[11px] font-semibold text-primary-soft"
                    >
                      Unmute
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-text-muted">
                  Stay on this tab while the verified timer runs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant={isPlaying ? "secondary" : "primary"}
                  onClick={togglePlayPause}
                  disabled={
                    Boolean(activeVastUrl) ||
                    loadingVast ||
                    claiming ||
                    currentVideo.completed
                  }
                >
                  {loadingVast ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : activeVastUrl ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : claiming ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="size-4" />
                  ) : (
                    <Play className="size-4" />
                  )}
                  {loadingVast
                    ? "Loading player..."
                    : activeVastUrl
                      ? "Pre-roll playing..."
                      : claiming
                        ? "Verifying..."
                        : currentVideo.completed
                          ? "Already watched"
                          : isPlaying
                            ? "Pause"
                            : watchedSeconds > 0
                              ? "Resume"
                              : "Play"}
                </Button>
                {currentIdx < videos.length - 1 && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => selectVideo(currentIdx + 1)}
                  >
                    Next video <ArrowRight className="size-4" />
                  </Button>
                )}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  className="grid size-11 place-items-center rounded-xl border border-border bg-canvas text-text-muted transition hover:text-text"
                >
                  {isFullscreen ? (
                    <Minimize className="size-4" />
                  ) : (
                    <Maximize className="size-4" />
                  )}
                </button>
                <Badge tone={dailyCapReached ? "warning" : "success"}>
                  {dailyCapReached
                    ? "Quota full"
                    : `+₹${currentVideo.reward.toFixed(2)}`}
                </Badge>
              </div>
            </div>

            <div className="mt-6">
              <div className="mb-2 flex justify-between text-xs">
                <span className="text-text-muted">
                  {formatSeconds(watchedSeconds)} watched of{" "}
                  {formatSeconds(currentVideo.duration_seconds)}
                </span>
                <span className="font-semibold text-success-soft">
                  + ₹{currentVideo.reward.toFixed(2)}
                </span>
              </div>
              <Progress
                value={currentVideo.completed ? 100 : progress}
                tone={currentVideo.completed ? "success" : "primary"}
              />
            </div>
          </Card>

          {statusMsg && (
            <div className="flex flex-col gap-3 rounded-[1.15rem] border border-success-border bg-success-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5 text-sm font-medium text-success-soft">
                <Check className="size-5 shrink-0" />
                <span>{statusMsg}</span>
              </div>
              {currentIdx < videos.length - 1 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="success"
                  onClick={() => selectVideo(currentIdx + 1)}
                >
                  Play next video
                </Button>
              ) : (
                <Link
                  href="/surveys"
                  className={buttonClass({ variant: "success", size: "sm" })}
                >
                  Open surveys
                </Link>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="flex flex-col gap-3 rounded-[1.15rem] border border-warning-border bg-warning-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-sm text-warning-soft">
                <Target className="mt-0.5 size-5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <Link
                href="/surveys"
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                Try surveys
              </Link>
            </div>
          )}

          <div className="flex items-start gap-3 rounded-2xl border border-warning-border bg-warning-subtle p-4">
            <Eye className="mt-0.5 size-5 shrink-0 text-warning-soft" />
            <div>
              <p className="text-xs font-semibold text-warning-soft">
                Keep this tab active
              </p>
              <p className="mt-1 text-[11px] leading-5 text-text-muted">
                Playback and the reward timer pause when you switch tabs.
                Credits are verified server-side after completion.
              </p>
            </div>
          </div>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">
                Daily quota
              </h3>
              <Badge tone="primary">UTC</Badge>
            </div>
            <div className="mt-5 flex items-end justify-between">
              <p className="font-display text-3xl font-semibold tabular-nums">
                {dailyUsed}{" "}
                <span className="text-base text-text-dim">/ {dailyLimit}</span>
              </p>
              <p className="text-xs text-text-muted">
                {Math.max(0, dailyLimit - dailyUsed)} remaining
              </p>
            </div>
            <div className="mt-4">
              <Progress
                value={quotaPct}
                tone={dailyCapReached ? "warning" : "primary"}
              />
            </div>
            <p className="mt-4 text-[10px] leading-4 text-text-dim">
              Paid cap resets daily at 00:00 UTC. Additional videos may be
              available without rewards.
            </p>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-border p-4">
              <h3 className="font-display text-sm font-semibold">
                Playlist queue
              </h3>
            </div>
            <div className="divide-y divide-border">
              {videos.map((video, index) => {
                const active = index === currentIdx;
                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => selectVideo(index)}
                    className={`flex w-full items-center gap-3 p-3.5 text-left transition ${
                      active ? "bg-primary-subtle" : "hover:bg-white-subtle"
                    }`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                        video.completed
                          ? "bg-success-subtle text-success-soft"
                          : active
                            ? "bg-primary text-white"
                            : "bg-white-subtle text-text-dim"
                      }`}
                    >
                      {video.completed ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Play className="size-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">
                        Video {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="block text-[10px] text-text-dim">
                        {formatSeconds(video.duration_seconds)}
                      </span>
                    </span>
                    <span
                      className={`font-display text-[11px] ${
                        video.completed || !dailyCapReached
                          ? "text-success-soft"
                          : "text-text-dim"
                      }`}
                    >
                      {video.completed
                        ? "Watched"
                        : dailyCapReached
                          ? "Cap full"
                          : `₹${Number(video.reward).toFixed(2)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="border-primary-border bg-primary-subtle p-5">
            <Trophy className="size-5 text-primary-soft" />
            <h3 className="mt-4 font-display text-sm font-semibold">
              Earn more in less time
            </h3>
            <p className="mt-2 text-[11px] leading-5 text-text-muted">
              A single matched survey can pay more than your full daily video
              cap.
            </p>
            <Link
              href="/surveys"
              className="mt-4 flex items-center gap-2 text-xs font-semibold text-primary-soft"
            >
              Browse surveys <ArrowRight className="size-3.5" />
            </Link>
          </Card>
        </aside>
      </div>
    </AppShell>
  );
}

export default function WatchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-text-muted">
          Loading Video Hub...
        </div>
      }
    >
      <WatchContent />
    </Suspense>
  );
}
