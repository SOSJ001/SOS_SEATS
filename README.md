# SOS SEATS

Event ticketing for Sierra Leone. Buyers pay with Orange Money or Afrimoney through Monime. Organisers create events, issue tickets, and withdraw proceeds. Door staff scan entry QR codes.

Live: [https://sosseats.netlify.app](https://sosseats.netlify.app)

## Product

- Public marketplace, event detail, and checkout
- Buyer guide at `/how-to-buy`
- Organiser event create/publish, wallet, and withdraw
- Attendee My Tickets with entry QR
- Ticket transfers by username
- Door scanner and door-staff invite / assign
- Password reset: email link (Resend) for email accounts, Telegram code for phone accounts, support fallback

## Stack

- SvelteKit 1, Svelte 4, Vite
- Tailwind CSS, lucide-svelte, Plus Jakarta Sans / Space Grotesk
- Supabase (Postgres + RLS)
- Kit `/api` routes and `$lib/server/*` for privileged I/O
- Monime payment codes and webhooks
- Resend (password reset email) and the Telegram Bot API (password reset for phone accounts)
- html5-qrcode / qrcode for scanning and ticket QR
- Netlify hosting via `@sveltejs/adapter-auto`

`@solana/web3.js` remains in dependencies for residual / SKIP roadmap work. It is not the primary payment path.

## Design and roadmap

- [HI-FI (Figma)](https://www.figma.com/design/r7WJ5vTjJU3Bl4fz4ZQfnV/HI-FI)
- [DETAILED BUILD ROADMAP (FigJam)](https://www.figma.com/board/IARA8qABonZqDXM1I4P7Lq/DETAILED-BUILD-ROADMAP)

## Architecture notes

- App I/O uses plural tables only (`events`, `guests`, `orders`, …). Singular legacy tables were dropped; `legacy_id_map` is the merge audit trail.
- New privileged work belongs under `$lib/server/<domain>`, not new Kit service-role helpers in `src/lib/supabase.js`.
- Product sessions use a signed `userSession` cookie (`SESSION_SECRET`).
- Password reset tokens live in `password_reset_tokens` (tokens and codes are stored hashed, service role only). Logic is in `src/lib/server/auth/passwordReset.ts`.

## Getting started

### Prerequisites

- Node.js 22 LTS recommended (20 or newer works) and npm
- A Supabase project
- Optional: a Monime account, a Resend account, and a Telegram bot (only needed for payments and password reset)
- Docker Desktop, only if you copy the schema with `supabase db dump` (see Database)

### Install

```bash
git clone https://github.com/SOSJ001/SOS_SEATS.git
cd SOS_SEATS
npm install
```

### Environment

```bash
# macOS / Linux
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

Then fill in `.env` (see Configuration). The Supabase keys and `SESSION_SECRET` are the minimum to start the app.

### Database

The `supabase/migrations/` folder is a change history, not a from-empty schema. The first file already alters `events`, and several `20250723...` files share a timestamp, so `supabase db push` on a fresh project will fail.

Easiest: point `.env` at the existing SOS SEATS Supabase project (ask the maintainer for access).

New project: copy the schema from the existing one.

```bash
supabase login
supabase init                                  # once; the repo has no supabase/config.toml
supabase link --project-ref <existing-project-ref>
supabase db dump --schema public -f schema.sql # runs pg_dump in Docker, so Docker must be running
```

Run `schema.sql` in the new project's SQL editor, then apply any newer files from `supabase/migrations/` in filename order.

Storage is not part of a `public` dump. Run `supabase/migrations/20250723000001_storage_bucket.sql` in the SQL editor; it creates the public `event_images` bucket (5 MB limit, jpeg/png/gif/webp) and its base policies. Then compare the `storage.objects` policies with the existing project (Dashboard > Storage > Policies), since later migrations adjusted them.

New schema changes go in a new timestamped file in `supabase/migrations/`.

### Run

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The dev server restarts itself when `.env` changes; on Netlify you need a redeploy instead.

### Scripts

```bash
npm run dev          # dev server
npm run build        # production build
npm run preview      # serve the production build locally
npm run check        # svelte-check type checking
npm run check:watch  # svelte-check in watch mode
```

`npm run check` currently reports existing type errors in some older files. `npm run build` is the reliable check for a working build.

## Configuration

Copy `.env.example` to `.env`, then set:

```env
# Supabase (required). The service role key is server only; never expose it as PUBLIC_*.
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Session cookie HMAC (required in production, 32+ characters)
SESSION_SECRET=

# Fees (see .env.example for mode / percent / flat options)
PUBLIC_BOOKING_FEE_MODE=percent
PUBLIC_BOOKING_FEE_PERCENT=0.99
PUBLIC_BOOKING_FEE_FLAT=1
PUBLIC_PLATFORM_FEE_PERCENT=5
PUBLIC_WITHDRAWAL_MONIME_FEE_PERCENT=1

# Monime (server only; never expose as PUBLIC_*)
MONIME_API_KEY=
MONIME_SPACE_ID=
MONIME_ENVIRONMENT=test
MONIME_PAYOUT_API_KEY=
MONIME_WEBHOOK_SECRET=

# Password reset email (Resend)
RESEND_API_KEY=
RESEND_FROM="SOS SEATS <no-reply@yourdomain.com>"

# Password reset for phone accounts (Telegram bot from BotFather)
TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
TELEGRAM_WEBHOOK_SECRET=

# Cloudflare Turnstile (optional; bot check on sign-up, sign-in and reset)
PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET=
TURNSTILE_HOSTNAMES=localhost,127.0.0.1

# Base URL for reset links (optional; defaults to the request origin)
PUBLIC_APP_URL=
```

Generate `SESSION_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Notes:

- `MONIME_ENVIRONMENT`: use `test` for development. Leaving it empty means `live`.
- `MONIME_PAYOUT_API_KEY` is optional and falls back to `MONIME_API_KEY`.
- `MONIME_WEBHOOK_SECRET` must be at least 32 characters (see Webhooks).
- `RESEND_FROM` must use a domain verified in Resend (`sosseats.app` is verified). For quick testing, `onboarding@resend.dev` works but only delivers to your own Resend account email.
- `TELEGRAM_BOT_USERNAME` is the bot username without the `@`. `TELEGRAM_WEBHOOK_SECRET` may only contain letters, digits, `_` and `-`.
- If the Telegram keys are missing, choosing Telegram on the reset page shows "Telegram reset is not available right now. Please contact support."
- If the Resend keys are missing, the reset page still shows "Check your inbox" (it never reveals whether an account exists), but no email is sent and the server logs "Resend is not configured". Set both Resend keys before relying on email reset.

- Turnstile: set `PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` from the Cloudflare dashboard. `TURNSTILE_HOSTNAMES` is a comma separated list of hostnames allowed in the siteverify response; list every domain the site is served from, and add the same domains to the widget in Cloudflare. If `TURNSTILE_SECRET` is unset, the check is skipped and sign-in falls back to a short per-account lock.
- On Netlify, set `TURNSTILE_HOSTNAMES` to your production domains (for example `yourdomain.com,www.yourdomain.com`), not `localhost`. If it is wrong, every Turnstile check fails in production.
- `PUBLIC_APP_URL` (for example `https://sosseats.app`) pins the domain used in reset emails.

Monime account and Space setup: [Monime](https://monime.io/).

## Auth abuse protection

Limits are stored in the `auth_rate_events` table (migration `20261211120000_auth_rate_limits.sql`) and checked atomically in Postgres. Keys are hashed; IPv6 is grouped by /64.

| Surface | Limit |
| --- | --- |
| Sign-in per IP | 100 per 15 min |
| Sign-in per account and IP | 10 failures per 15 min |
| Sign-in per account | Turnstile after 3 failures in 15 min, hard stop at 50 per hour |
| Sign-up per IP | 30 per hour, Turnstile always |
| Reset request | 3 per identifier per 15 min, 30 per IP per hour, Turnstile always |
| Reset emails | 3 per account per hour, 5 per day, 80 site wide per day |
| Reset confirm per IP | 60 per 10 min, 5 wrong codes per token |
| Telegram bot | 5 replies per user per 10 min |

Turnstile actions: `signup`, `login`, `staff_login`, `password_reset`.

Recommended Supabase dashboard settings: raise Auth rate limits to fit shared mobile IPs, enable leaked password protection, set OTP expiry to 3600 seconds or less, and keep Postgres up to date.

## Webhooks

### Monime

Endpoint: `POST /api/monime/webhook`. Set `https://<site>/api/monime/webhook` as the webhook URL in the Monime dashboard, and put that webhook's signing secret in `MONIME_WEBHOOK_SECRET`. Requests are verified with the `Monime-Signature` header.

### Telegram

Endpoint: `POST /api/telegram/webhook`. Register it once per domain by opening this URL in a browser:

```text
https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://sosseats.app/api/telegram/webhook&secret_token=<SECRET>
```

Check it with:

```text
https://api.telegram.org/bot<TOKEN>/getWebhookInfo
```

Replace `<TOKEN>` with `TELEGRAM_BOT_TOKEN` and `<SECRET>` with `TELEGRAM_WEBHOOK_SECRET`, including the angle brackets.

### Local testing

Webhooks need a public HTTPS URL. Use the deployed site, or a tunnel to your dev server:

```bash
ngrok http 5173
# or
cloudflared tunnel --url http://localhost:5173
```

The Vite dev server rejects unknown hosts, so add the tunnel hostname to `server.allowedHosts` in `vite.config.js`. Re-register the webhook whenever the tunnel URL changes.

## Troubleshooting

- `Resend send failed: 403 ... not authorized to send emails from <domain>`: the domain in `RESEND_FROM` does not match the domain verified in Resend (or the API key is restricted to another domain). For example `sosseats.com` instead of the verified `sosseats.app`.
- Telegram bot does not reply: open `getWebhookInfo`. A 401 error means `TELEGRAM_WEBHOOK_SECRET` differs from the registered `secret_token`; a 404 means the code is not deployed at that URL; a 301 or 302 means the registered URL redirects (for example the `netlify.app` subdomain redirecting to the primary domain). Telegram does not follow redirects, so register the primary domain.
- Tunnel requests blocked by Vite: add the tunnel host to `server.allowedHosts` in `vite.config.js`.

## Deployment (Netlify)

1. Connect the GitHub repo to Netlify. `adapter-auto` detects Netlify at build time, so no extra adapter is needed.
2. Build command: `npm run build`.
3. Add every variable from Configuration under Site configuration > Environment variables.
4. Redeploy after changing environment variables.
5. When the domain changes (for example to `sosseats.app`), re-run `setWebhook` for Telegram and update the Monime webhook URL.

## Team

- Jennifer E.K Kargbo: Lead Writer and Content Creator
- Amara D. James: Product Manager and UX Designer
- Michael S.O.S Johnson: Lead Developer
