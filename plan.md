# Implementation Plan — playhub4u backend hardening (free-tier only)

> Living document. Every agent working on this repo should read this file and
> `CONSTRAINTS.md` before writing code, and tick items off as they land.
> Last updated: 2026-12-03 (user profile page added; the sidebar user card links to it)

---

## 1. Goal

Make the existing Next.js + MongoDB app **safer, more reliable and easier to
change**, while:

- **using only free-tier / self-hostable services** — no paid managed service,
  no credit card, no "free trial that expires";
- **keeping the public API contract stable** (`balance` and all money values stay
  in rupees as numbers) so the user can redesign the frontend in Figma later
  without backend breakage;
- **leaving the backend/business logic untouched** — auth, OTP, sessions, APIs,
  providers, VAST, fraud controls, wallet, withdrawals, referrals, streaks,
  history and server verification all stay. The visual layer was replaced with
  the user-supplied design template at their request; the user still owns
  future visual changes.

## 2. Baseline (what existed before this work)

| Area | Current state |
|---|---|
| Framework | Next.js 16.4.6, React 19.3, TypeScript strict, Tailwind 4, Turbopack |
| Data | MongoDB driver 7 (raw), collections: users, user_security, email_otps, ledger_entries, daily_claims, referrals, watch_logs, withdrawals, videos |
| Auth | Email OTP (Nodemailer/SMTP) + hand-signed HMAC cookie, 30 days |
| Money | `lib/earn.ts` + `lib/db-ops.ts`: 55/45 split, 10% referral, daily streak, UPI withdrawal, ledger with reversals |
| External partners | CPX Research, BitLabs, ToroX, AyeT (surveys + postbacks), Hilltop VAST video ads |
| Site lock | `middleware.ts` maintenance mode, locked by default |
| Tests / CI / env docs | none before this work |

## 3. Hard constraints (free tier)

| Need | Chosen solution | Why it stays free |
|---|---|---|
| Hosting + API | **Vercel Hobby** (already implied by code) | Free tier |
| Database, rate limits, job queue | **MongoDB Atlas M0** (512 MB free) — already in use | Reuse existing free database instead of adding Redis |
| Validation | **Zod** (MIT, open source) | Library, not a service |
| Money math | `lib/money.ts` integer-paise helpers (no dependency) | Plain code |
| Auth | Harden the **existing** custom OTP flow; no Auth.js/Clerk migration | Avoids paid seats and a risky rewrite of a working OTP + referral + fingerprint flow |
| Scheduled worker | **GitHub Actions cron** (free) hitting a secret-protected API route | Vercel Hobby allows only ~2 cron runs/day; GitHub Actions gives ~5 min cadence |
| Email | Existing **SMTP** (Gmail/Resend/Brevo free tiers) | Unchanged |
| Tests | **Vitest + @vitest/coverage-v8** (open source) | Local/CI, free |
| CI | **GitHub Actions** (free for public repos, 2000 min/mo private) | Free |
| Error monitoring | Structured logs (`lib/logger.ts`); Sentry free tier optional, opt-in via env | No key required to run the app |

> Free-tier limits change. Numbers above are planning assumptions — verify at
> signup before depending on them. Nothing in the design requires a paid upgrade.

## 4. Architecture decisions & trade-offs

1. **Reuse MongoDB for rate limiting and the postback outbox.** In-memory `Map`s
   reset on every serverless cold start and are not shared between instances.
   `rate_limits` and `postback_jobs` collections with TTL indexes cost nothing
   extra on Atlas M0. Trade-off: a couple of extra DB writes per OTP request.
2. **Postbacks are async with an outbox + worker.** The partner receives `1`
   immediately; a MongoDB job records the work; a protected
   `/api/cron/postbacks` endpoint processes with retries and idempotency.
   Trade-off: credit lands within ~5 minutes instead of instantly.
   Uniqueness key includes `kind` so a reversal of the same transaction id is
   **not** treated as a duplicate credit.
3. **Money values stay in rupees at the API boundary.** `lib/money.ts` uses
   integer paise internally to kill floating-point drift. Full DB storage
   migration to paise is deferred because it would change the contract the
   user's future frontend depends on.
4. **Auth is hardened, not replaced.** Central env validation, Zod input
   schemas, session-version revocation, DB-backed rate limits and Origin
   checks. Auth.js remains an optional future migration.
5. **Layered but not over-abstracted.** Routes validate → call service →
   return. DB access is behind small store interfaces where it buys testability.
6. **Frontend stays visually untouched.** Only `app/layout.tsx` changed (type
   fix). Server Components / TanStack Query wait for the user's new design.

## 5. Task list

### Phase 0 — Documentation ✅
- [x] **T0.1** `plan.md` with decisions, free-tier choices and tasks.
- [x] **T0.2** `CONSTRAINTS.md` with the enforced quality bar.
- [x] **T0.3** `.env.example` listing every variable; `.gitignore` allows it.

### Phase 1 — Foundations ✅
- [x] **T1.1** `lib/env.ts`: validated env accessors, no build-time crash + 6 tests.
- [x] **T1.2** `lib/money.ts`: integer-paise arithmetic + 6 tests.
- [x] **T1.3** `lib/validation.ts`: Zod schemas for all request bodies + 8 tests.
- [x] **T1.4** `lib/rate-limit.ts`: MongoDB store + TTL index + 4 tests.
- [x] **T1.5** Vitest config, `npm test`, `npm run test:coverage`, `npm run check`.
- [x] **T1.6** Fixed pre-existing `LayoutProps` type error in `app/layout.tsx`.

**Checkpoint A:** ✅ `npm run check` and `npm test` green; no route behavior changed.

### Phase 2 — Validation & rate limits in routes ✅
- [x] **T2.1** OTP send/verify use Zod + shared DB rate limiter.
- [x] **T2.2** Withdraw POST uses Zod; UPI validation centralized.
- [x] **T2.3** Watch complete uses Zod; VAST limiter moved to MongoDB.
- [x] **T2.4** `lib/api.ts` unifies errors, JSON parsing, rate-limit responses; `me` uses it. Other routes keep their original response shapes intentionally.
- [x] **T2.5** Postback params normalized through Zod before signature verification.

**Checkpoint B:** ✅ all input paths validated; in-memory rate limiters gone; 24 tests green at this point.

### Phase 3 — Reliable postbacks ✅
- [x] **T3.1** `postback_jobs` collection + unique/queue/TTL indexes in `mongodb.ts`.
- [x] **T3.2** `lib/postback-queue.ts`: enqueue, claim, complete, fail/retry.
- [x] **T3.3** Postback route enqueues and returns `1` immediately.
- [x] **T3.4** `/api/cron/postbacks` protected by `CRON_SECRET` (timing-safe compare).
- [x] **T3.5** `.github/workflows/postback-worker.yml` every 5 minutes (free).
- [x] **T3.6** 6 unit tests: dedupe, reversal, credit, retry/backoff, max attempts, terminal user_not_found.

**Checkpoint C:** ✅ unit-tested end-to-end logic. Live-DB smoke test still needs real env values — pending user setup.

### Phase 4 — Security hardening ✅
- [x] **T4.1** Origin/CSRF check on all cookie-auth state-changing routes + 4 tests.
- [x] **T4.2** `sessionVersion` on users; logout bumps it; `getSession` rejects stale cookies.
- [x] **T4.3** Structured JSON logger (`lib/logger.ts`); Sentry remains opt-in.
- [x] **T4.4** HSTS + report-only CSP added to `next.config.ts`.
- [x] **T4.5** Removed unused `bcryptjs` and `@types/bcryptjs`.

**Checkpoint D:** ✅ `npm run check`, 34 tests, and `npm run build -- --webpack` pass locally.

### Phase 5 — Data layer & operations ✅ (optional ADR deferred)
- [x] **T5.1** Decision: no separate repository layer yet. Read routes query MongoDB directly; store interfaces exist only where they buy testability (rate limits, postback queue). Avoids premature abstraction.
- [x] **T5.2** `PATCH /api/admin/withdrawals/[id]` protected by `ADMIN_SECRET`: approve → reject → pay state machine, transactional refund + compensating ledger entry on reject, hashed admin identity, 8 tests.
- [x] **T5.3** Manual "pay" action replaces an automated payout job: there is no free payout API, and UPI transfers happen outside the app. Admin records the UTR after paying.
- [ ] **T5.4** Optional: Mongoose/Drizzle migration ADR — decide only if the repository layer gets painful.

### Phase 6 — Frontend architecture (design integration done; data-layer rewrite pending)
- [ ] **T6.1** Move initial data fetching from client `useEffect` to Server Components + Suspense.
- [ ] **T6.2** Add TanStack Query for client refresh/caching if still needed.
- [x] **T6.3** Integrate the supplied design template across every route — presentation only. Shared `components/ui.tsx` primitives, `AppShell`, `Logo`, rose/lavender theme in `app/globals.css`; all auth/OTP/session/API/provider/VAST/wallet/withdrawal/referral/streak/history/server-verification logic preserved, including loading/error/empty/disabled/cap-reached/reversed/pending states. Templates left untouched in `design-template/` as reference.
- [x] **T6.4** Make the dashboard earnings chart real: authenticated `GET /api/earnings?period=1D|1W|1M|6M`, MongoDB `$dateToString` bucketing in `Asia/Kolkata`, reversed credits excluded, balance returned from the same request. `components/EarningsChart.tsx` draws the template area chart from the real points, switches period pills, syncs the wallet balance, and handles loading/error/empty states. `lib/earnings.ts` window/bucket math ships with 8 tests. The dashboard no longer downloads 100 history rows just to draw a week.
- [x] **T6.5** Make the dashboard streak card real: shared pure `lib/streak.ts` (UTC claim-day math matching `claimDailyStreak`, reward-cycle wrap, stale-streak reset; 9 tests), authenticated `GET /api/streak` returning `{ streak }` with `Cache-Control: no-store`, and `/api/surveys` refactored onto the same helper. `components/StreakCard.tsx` replaces the static “Day 5 / ₹1.50” card with real day, current streak, next reward and claim-ready state, claims through the existing `POST /api/streak`, refreshes on tab visibility, and handles loading/error/claimed states. A successful claim updates balance, lifetime earnings and the earnings chart.

### Phase 7 — CI & quality gates ✅ (initial)
- [x] **T7.1** `.github/workflows/ci.yml`: `npm ci`, check, test, build, audit.
- [x] **T7.2** Coverage ratchet recorded in `CONSTRAINTS.md` (14.35% of all `lib/` lines today; legacy files untested).
- [x] **T7.3** `npm audit --omit=dev --audit-level=high` in CI — currently 0 vulnerabilities.

## 6. Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Async postback delays user credit | Medium | 5-min worker cadence; ledger idempotent; UI can show "processing" later |
| Atlas M0 512 MB limit | Medium | TTL indexes on OTP/rate-limit/jobs; history capped at 100; archive old ledger later |
| GitHub Actions cron drift/failure | Medium | Worker is idempotent; missed run retried next run; Vercel Cron documented as fallback |
| Session changes lock users out | High | `sessionVersion` defaults to 0; existing cookies remain valid until bumped |
| Windows local build fails with Turbopack | Low | Use `npm run build -- --webpack`; CI on Linux uses default Turbopack |
| Frontend redesign breaks API | Medium | Response shapes unchanged; this document is the contract reference |

## 7. Open questions for the user
- SMTP: workspace mailbox (App Password) is configured for local testing; confirm whether production keeps it or rotates to a dedicated sender.
- Do you already have a Vercel project, or should we document a from-scratch deploy?
- Should withdrawal approval stay manual, or be automated later?
- Which GitHub repo should host the Actions cron (for `APP_URL` / `CRON_SECRET`)?

## 8. Progress log
- 2026-12-02 — Explored repo; wrote baseline analysis and plan.
- 2026-12-02 — Phase 0–2 landed: env/money/validation/rate-limit foundations, 24 tests, all routes validated, in-memory limiters removed.
- 2026-12-02 — Phase 3 landed: postback outbox + protected worker + GitHub Actions cron + 6 tests. Fixed a clock inconsistency the tests exposed.
- 2026-12-02 — Phase 4 landed: CSRF, session versioning, logger, HSTS/CSP report-only, removed bcryptjs. 34 tests green.
- 2026-12-02 — CI workflow added; `npm audit` clean; Webpack build verified locally (Turbopack native binding unavailable on this Windows machine).
- 2026-12-02 — Phase 5 landed: protected admin review API with transactional refund on reject; 42 tests green; build clean. Only optional ADR and the user-owned frontend design remain.
- 2026-12-03 — Design template integrated across all routes (landing, login, dashboard, surveys, watch, wallet, history, legal, maintenance). Presentation layer only: API contracts, auth/OTP, VAST/timer, fraud checks, wallet/withdrawal, referrals, streaks and verification unchanged. `npm run check` clean, 42 tests pass, `next build --webpack` succeeds with real utility CSS after switching to standard PostCSS (`postcss.config.mjs` + `@tailwindcss/postcss`), which also keeps the documented Windows webpack fallback usable. Phase 6.1–6.2 (Server Components / TanStack Query) remain deferred.
- 2026-12-03 — Fidelity pass against `design-template/src/App.tsx`: dashboard now uses the template SVG area chart with 1D/1W/1M/6M pills, template opportunity rows and Day 5 streak card; surveys use the Segmented tabs, template sample cards, Settings2 header control, day-number streak cells and the "Provider preview" unconfigured state; history uses All / Money Earned / Withdrawals tabs, search-by-reference, Source filter and compact balance line; watch/history/wallet copy and spacing aligned; shell adds Bell and Settings controls plus a sidebar Settings entry. Real API values still drive balances, quotas, streak, referrals, filters and every state. Template files remain untouched; check/tests/build re-verified.
- 2026-12-03 — Local backend enabled with the provided `.env.local`: MongoDB Atlas ping and SMTP transport verify both pass; end-to-end OTP send → hash match → verify → session → `/api/me`, plus `/api/history`, `/api/videos`, `/api/withdraw` and `/api/surveys`, all return 200. Fixed `refSchema` so an explicitly empty referral code is accepted (43 tests green). Added `dev:webpack` for Windows hot reload; `.env.local` remains gitignored and secrets are never committed.
- 2026-12-03 — Dashboard earnings chart is now real and dynamic. Added `lib/earnings.ts` (IST day/hour/month windows, bucket labels/titles, fills and rounding; 8 tests) and authenticated `/api/earnings` (MongoDB `$dateToString` aggregation, reversed credits excluded, `Cache-Control: no-store`, invalid period `400`, no session `401`). Replaced the static SVG in `app/home/page.tsx` with `components/EarningsChart.tsx`: real area/line geometry, hover/tap tooltip, dynamic x-axis labels, period switching for 1D/1W/1M/6M, balance sync, and loading/error/empty states. Verified against the local Atlas data: all four periods return `200`, response totals equal the sum of points, and anonymous/invalid requests return `401`/`400`. 51 tests green; `npm run check` and `npm run build -- --webpack` pass.
- 2026-12-03 — Dashboard streak card is now real. Added `lib/streak.ts` (UTC claim-day math matching `claimDailyStreak`, latest-claim selection, stale reset, seven-day reward wrap; 9 tests), authenticated `GET /api/streak` returning the same `{ streak }` shape as `/api/surveys`, and refactored `/api/surveys` onto the shared helper so both surfaces cannot drift. Replaced the static “Day 5 / ₹1.50” card with `components/StreakCard.tsx`: real day badge, current streak, next reward, dynamic bars, visibility refresh, loading/error/claimed states, and claim through the existing `POST /api/streak`; success updates balance, lifetime earnings and the earnings chart. Verified the live API returns `200` and matches `/api/surveys` for the test account (`claimedToday:false`, day 3, ₹1.00), and a headless browser render shows “Day 3 / Claim ₹1.00”; anonymous requests return `401`. 60 tests green; `npm run check` and `npm run build -- --webpack` pass.
- 2026-12-03 — Pre-launch cleanup and git preparation. Renamed `middleware.ts` to `proxy.ts` for the Next 16 proxy convention, moved `@types/nodemailer` to devDependencies, renamed the package to `playhub4u` with Node `>=22`, documented `NEXT_PUBLIC_SITE_URL`, added `README.md` and `.nvmrc`, and removed the empty `scripts/` directory, generated `tsconfig.tsbuildinfo` and stale pre-hardening source zip. Left-aligned the dashboard search bar. `npm run check`, 60 tests, `npm run build -- --webpack`, and production `npm audit --omit=dev` all pass; remaining audit advisories are dev-only Vitest tooling.
- 2026-12-03 — Mobile shell simplification. Removed the hamburger button and its navigation drawer from the mobile header, since the bottom navigation already covers every route on phones, and put a `LogOut` sign-out button in that slot instead (below `lg` only). The desktop sidebar and its sign-out control are unchanged. Verified with a headless browser: at 390px the header sign-out is visible, the menu button is gone and the bottom nav is visible; at 1280px the header sign-out is hidden and the sidebar sign-out is visible. `npm run check`, 60 tests and `npm run build -- --webpack` all pass.
- 2026-12-03 ??? Mobile top header made sticky with glass background. On phones (< lg) the header (user name, ? balance, bell, sign-out) stays fixed at the top while page content scrolls beneath it; overflow-x-hidden on app-backdrop/app-frame/main eliminates any horizontal scroll on mobile. On laptops/desktops (>= lg) the header reverts to static inside the frame and scrolling is unchanged. Verified headless: at 390px headerTopAfter600Scroll moves from 0 to -200/0 (stays fixed) with position sticky; at 1280px position static scrolls away with the page. Zero horizontal overflow on home, surveys, watch, history and withdraw.
- 2026-12-03 - Mobile top header is now truly fixed on phones. The previous sticky attempt was defeated by overflow-x-hidden on the app frame/backdrop (an overflow ancestor becomes a scroll container), and a bad .header CSS block was removed from globals.css. The header now uses fixed inset-x-0 top-0 z-40 below lg only, with main padding-top 5.75rem so content starts below it; at lg it returns to the normal static desktop header. Verified in headless Edge at 390px: position fixed, header top stays 0 after scrolling, sign-out and balance are visible, hamburger is gone, bottom nav remains, horizontal overflow is 0. At 1280px the header is static and scrolls with the page while the sidebar sign-out remains. npm run check, 60 tests, and npm run build -- --webpack pass.
- 2026-12-03 - Desktop sidebar is now a fixed column. The app frame gets a definite viewport height on lg/xl (h-[calc(100vh-3.5rem)]/h-[calc(100vh-5rem)]) with min-h-0, and the right column becomes the only scroll container (lg:overflow-y-auto lg:h-full lg:min-h-0). The sidebar stretches to that height so Settings, Sign out and the account card sit at the bottom of the visible frame instead of the end of a long page. Body scroll is disabled on laptop widths. Verified headless at 1280x800: body overflow 0, sidebar 53-747 (inside 800px viewport), Settings/Sign out/account card all fully visible without scrolling, right column scrolled to 900 while the sidebar stayed put. Phone 390px is unchanged (fixed top header, no sidebar, bottom nav, no horizontal overflow). npm run check, 60 tests, and npm run build -- --webpack pass.
- 2026-12-03 - Removed the duplicate wallet pill in the top header on laptop widths. When the header actions were reordered earlier, the mobile-only balance span lost its lg:hidden class, so both that span and the desktop wallet link rendered at lg+. Restored lg:hidden on the mobile pill, leaving the clickable wallet link as the single desktop control and the visible pill on phones. Verified headless: 1280px has exactly one visible wallet pill (the link), 390px has exactly one visible pill (the span); no layout shift. npm run check and npm run build -- --webpack pass.
- 2026-12-03 - Added a user profile page at /profile, reachable from the user card in the left sidebar. New authenticated GET /api/profile returns identity and progress (username, email, status, member since, last login, referred-by, balance and lifetime totals) as a profile object with rupee numbers, kept separate from /api/me so the existing dashboard contract is unchanged. app/profile/page.tsx follows the existing theme with PageTitle, Card, Badge and Stat, and shows loading, error and mobile layouts. The sidebar user card is now a link with an active state and hover affordance. Verified headless: sidebar link points to /profile; at 1280px the page shows utkarsh and the account email plus stats; at 390px the same content renders with no horizontal overflow; anonymous /api/profile returns 401. npm run check, 60 tests, and npm run build -- --webpack pass.
