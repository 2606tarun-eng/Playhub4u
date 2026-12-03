# Constraints

Last reviewed: 2026-12-02

Read this before writing code. Do not weaken it to make a change pass.
The free-tier service constraint and the API contract are in `plan.md`.

## Floor (always enforced, no setup required)

- No new suppression comments: `@ts-ignore`, `eslint-disable`, or
  `// @ts-expect-error` without an adjacent reason.
- No unimplemented stubs: `throw new Error("Not implemented")`, empty
  `catch {}` that swallows a real failure.
- No skipped or deleted tests without a reason in the commit message.
- No secrets in source (use environment variables; see `.env.example`).
- Money API values remain rupees as numbers. Internal paise math is an
  implementation detail in `lib/money.ts`.
- No paid managed service. Free tier or self-hostable open source only.
- This file does not get weakened to make a change pass.

## Enforced with numbers

| Dimension | Rule | Checked by | Runs at |
|---|---|---|---|
| Types | Zero type errors | `npm run check` (`tsc --noEmit`) | every edit |
| Lint | Zero errors from our config | `npm run check` (`eslint .`) | every edit |
| Tests | Zero failing tests | `npm test` | every edit touching `lib/` or `app/api/` |
| Dependencies | No high/critical production vulnerabilities | `npm audit --omit=dev --audit-level=high` | CI |

Fast stage: `npm run check` (~5s). Task stage: `npm test` (~1s).
CI: `npm run check && npm test && npm run build && npm audit --omit=dev --audit-level=high`.

## Measured, not yet enforced (ratchets)

| Metric | Today | Direction |
|---|---|---|
| Coverage of `lib/` lines | 23.31% (legacy files untested) | must not fall |
| New `lib/` modules | money, validation, rate-limit, postback-queue, earnings, streak have tests | each new module must ship with a test |
| Bundle size (main) | not measured yet | must not grow without reason |

Note: diff-scoped coverage needs git; this folder is not a git repo yet, so the
ratchet is recorded here rather than enforced by a script. Add a diff-coverage
check when the repo is under version control.

## Exceptions

None open.

## Environment notes

- Local Windows builds: Turbopack native bindings are unavailable in this
  environment, so use `npm run build -- --webpack`. CI runs on Linux with the
  default Turbopack and is the authoritative build.
- `app/layout.tsx` uses an explicit `ReactNode` type instead of Next 16's
  generated `LayoutProps<"/">` global so `tsc` passes before a build.
