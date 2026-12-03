# playhub4u

Rewards platform for surveys, offerwalls, video tasks, referrals, daily streaks
and UPI withdrawals. Built on Next.js 16, React 19, MongoDB Atlas and Tailwind
CSS v4. Designed to run on free-tier infrastructure.

## Stack

- Next.js App Router + TypeScript
- React 19
- Tailwind CSS v4
- MongoDB Atlas (M0)
- Nodemailer SMTP OTP authentication
- Zod validation
- Vitest + v8 coverage

## Local setup

1. Use Node 22 or newer (`.nvmrc` is included).
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env.local` and fill in the required values:

   - `MONGODB_URI`
   - `AUTH_SECRET` (24+ characters)
   - `DATA_ENCRYPTION_KEY` (recommended, 24+ characters)
   - `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `NEXT_PUBLIC_SITE_URL`
   - `CRON_SECRET`, `ADMIN_SECRET`
   - Optional partner keys and `HILLTOP_VAST_URL`

4. Start the app:

   ```bash
   npm run dev
   ```

   On Windows, if the Turbopack native binding is unavailable, use:

   ```bash
   npm run dev:webpack
   ```

   Open `http://localhost:3000`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run dev:webpack` | Development server with webpack |
| `npm run check` | TypeScript + ESLint |
| `npm test` | Vitest suite |
| `npm run test:coverage` | Coverage report |
| `npm run build` | Production build |
| `npm run start` | Start the production server |

On Windows, production builds should use `npm run build -- --webpack` because the
local Turbopack native binding may be unavailable. CI on Linux uses the default.

## Deployment

- Deploy the repository to Vercel (or any Next.js host).
- Add every required variable from `.env.example` to the hosting environment.
- Set `MAINTENANCE_MODE=false` when the site should be public.
- Set `NEXT_PUBLIC_SITE_URL` to the canonical public URL used in referral links.

The postback worker workflow (`.github/workflows/postback-worker.yml`) calls
`/api/cron/postbacks` every five minutes. Configure the repository variable
`APP_URL` and the repository secret `CRON_SECRET` for it to run.

Withdrawals are reviewed manually through
`PATCH /api/admin/withdrawals/[id]` using the `ADMIN_SECRET` bearer token.

## Quality gates

```bash
npm run check
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

`plan.md` tracks implementation history and remaining work. `CONSTRAINTS.md`
records the quality bar. `AGENTS.md` contains notes for coding agents.
