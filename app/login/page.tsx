"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gift,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Logo from "@/components/Logo";
import { Badge, Button, Card, TextInput } from "@/components/ui";
import { collectDeviceFingerprint } from "@/lib/fingerprint";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const refCode = (searchParams.get("ref") || "").trim().toLowerCase();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const boxRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          router.replace("/home");
        } else {
          setCheckingAuth(false);
        }
      })
      .catch(() => {
        if (active) setCheckingAuth(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex animate-pulse items-center gap-2.5">
          <Logo />
        </div>
      </div>
    );
  }

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ref: refCode || undefined }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not send OTP.");
        setLoading(false);
        return;
      }

      setStep("otp");
      setResendCooldown(45);
      setInfo(`We sent a 6-digit code to ${email}.`);
      setLoading(false);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const fp = await collectDeviceFingerprint();
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          otp,
          ref: refCode || undefined,
          fp,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Invalid OTP.");
        setLoading(false);
        return;
      }

      router.push("/home");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  function handleDigit(index: number, raw: string) {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const chars = otp.padEnd(6, " ").split("");
    chars[index] = digit || " ";
    setOtp(chars.join(""));
    if (digit && index < 5) {
      boxRefs.current[index + 1]?.focus();
    }
  }

  function resetToEmail() {
    setStep("email");
    setOtp("");
    setError("");
    setInfo("");
  }

  const otpComplete = /^\d{6}$/.test(otp);

  return (
    <div className="grid min-h-screen bg-canvas text-text lg:grid-cols-[1.05fr_0.95fr]">
      <section className="flex flex-col p-5 sm:p-8 lg:p-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <button
            type="button"
            onClick={() => (step === "otp" ? resetToEmail() : router.push("/"))}
            className="mb-8 flex w-fit items-center gap-2 text-xs font-semibold text-text-muted hover:text-text"
          >
            <ArrowLeft className="size-4" />
            {step === "otp" ? "Change email" : "Back to home"}
          </button>

          <Badge tone="primary" className="mb-5 w-fit">
            <Gift className="size-3" />{" "}
            {refCode ? "You’re joining with an invite" : "Verified email sign-in"}
          </Badge>

          <h1 className="font-display text-3xl font-semibold tracking-tight">
            {step === "email"
              ? "Start earning in minutes"
              : "Check your inbox"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-text-muted">
            {step === "email"
              ? "Enter your email. We’ll send a secure one-time code — no passwords to remember."
              : `We sent a 6-digit verification code to ${email || "your email"}.`}
          </p>

          {step === "email" ? (
            <form onSubmit={handleSendOtp} className="mt-8 space-y-5">
              <TextInput
                label="Email address"
                placeholder="you@example.com"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                icon={<Mail className="size-4" />}
                required
                autoComplete="email"
              />

              {error && (
                <p className="rounded-xl border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger-soft">
                  {error}
                </p>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? "Sending OTP..." : "Send OTP code"}
                {!loading && <ArrowRight className="size-4" />}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-8">
              <p className="mb-2 text-xs font-semibold text-text-muted">
                Verification code
              </p>
              <div className="grid grid-cols-6 gap-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <input
                    key={index}
                    ref={(node) => {
                      boxRefs.current[index] = node;
                    }}
                    value={otp[index] === " " ? "" : otp[index] || ""}
                    maxLength={1}
                    inputMode="numeric"
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    aria-label={`Digit ${index + 1}`}
                    onChange={(event) => handleDigit(index, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Backspace" && !otp[index]?.trim()) {
                        boxRefs.current[index - 1]?.focus();
                      }
                    }}
                    className="aspect-square min-w-0 rounded-xl border border-border bg-surface text-center font-display text-lg font-semibold text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary-subtle"
                  />
                ))}
              </div>

              <div className="mt-4 flex justify-between text-xs text-text-dim">
                <span>Code expires in 10 minutes</span>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={() => handleSendOtp()}
                  className="font-semibold text-primary-soft disabled:cursor-not-allowed disabled:text-text-dim"
                >
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : "Resend code"}
                </button>
              </div>

              {info && (
                <p className="mt-4 rounded-xl border border-success-border bg-success-subtle px-3.5 py-2 text-xs text-success-soft">
                  {info}
                </p>
              )}

              {error && (
                <p className="mt-4 rounded-xl border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger-soft">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="mt-6 w-full"
                size="lg"
                disabled={loading || !otpComplete}
              >
                {loading ? "Verifying..." : "Verify & continue"}
                {!loading && <ArrowRight className="size-4" />}
              </Button>
            </form>
          )}

          <div className="mt-8 flex gap-3 rounded-xl border border-border bg-surface-soft p-4">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-success-soft" />
            <div>
              <p className="text-xs font-semibold">Verified accounts only</p>
              <p className="mt-1 text-[11px] leading-5 text-text-dim">
                One account per user. Device checks protect rewards and keep the
                platform fair for everyone.
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-[11px] text-text-dim">
            <span className="inline-flex items-center gap-1 font-medium">
              <Sparkles className="size-3 text-primary-soft" />
              Instant email OTP
            </span>
            <div className="flex items-center gap-3 font-medium">
              <Link href="/privacy" className="hover:text-text">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-text">
                Terms
              </Link>
            </div>
          </div>
        </div>
      </section>

      <aside className="relative hidden overflow-hidden border-l border-border bg-surface-soft lg:block">
        <div className="hero-grid absolute inset-0 opacity-40" />
        <div className="hero-glow absolute left-1/2 top-1/4 -translate-x-1/2" />
        <div className="relative flex h-full flex-col justify-center p-16">
          <Badge tone="success" className="mb-6 w-fit">
            <CheckCircle2 className="size-3" /> Zero setup fees
          </Badge>
          <h2 className="max-w-lg font-display text-4xl font-semibold leading-tight">
            Your time has value. We make sure you can see it.
          </h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-text-muted">
            Clear payouts, an immutable earnings history, and direct UPI
            withdrawals — designed to feel trustworthy at every step.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-3">
            {[
              ["55%", "shared with you"],
              ["₹50", "cashout minimum"],
              ["10%", "referral earnings"],
            ].map(([value, label]) => (
              <Card key={label} className="p-4">
                <p className="font-display text-xl font-semibold">{value}</p>
                <p className="mt-1 text-[10px] text-text-dim">{label}</p>
              </Card>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-text-muted">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
