# AlgoMate

Practice coding interviews with a real partner. AlgoMate pairs you with another developer, opens a shared
code editor with a problem, and gives you a video call, chat and an instant judge in one browser tab.

**Live site:** https://algo-mate.vercel.app

## Features

- **Matchmaking**: pick a difficulty and get paired with the next person who is looking, or invite a friend with a link.
- **Shared live editor**: Monaco editor synced with Yjs, live cursors with names, and undo that only undoes your own typing.
  Code is saved, so a reload or a late join never loses it.
- **Video call**: built-in 1:1 WebRTC call (peer to peer), with mute, camera on/off and clear permission errors.
- **Chat**: messages are saved with the room.
- **Judge**: Run checks the examples plus up to 5 of your own test cases; Submit checks every hidden test.
  Supports Python 3, C++ 17, Java, JavaScript and TypeScript.
- **343 problems** (97 easy, 218 medium, 28 hard): arrays, two pointers, sliding window, stacks, binary search,
  linked lists, trees, graphs, backtracking, dynamic programming, heaps, greedy, math and strings. Each has
  generated hidden tests that are checked against a reference solution.
- **Email code sign-in**: enter your email, get a 6-digit code, type it in. No password, and the account is created
  on first use. Password sign-in still works.
- **Guest mode**: start with just a name to practise solo and invite friends. Matchmaking needs an account;
  guests can add an email later and keep their progress.
- **Plans**: every account gets 7 free matchmaking sessions. **Pro** (₹99/month, Razorpay Subscriptions) unlocks
  unlimited matchmaking. Solo practice and invite-link rooms are always free.
- **Dashboard**: plan and renewal date, solved count by difficulty, acceptance rate, recent sessions and submissions.

## Tech stack

| Part | Choice |
| --- | --- |
| App | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS |
| Data and auth | Supabase: Postgres with row-level security, RPC functions, anonymous + email sign-in |
| Live sync | Supabase Realtime private channels (broadcast + presence) carrying Yjs updates |
| Video | WebRTC with "perfect negotiation"; STUN plus a TURN relay served by `/api/turn` |
| Judge | `/api/run` on the server: paiza.io → Wandbox fallback with retries, or your own Piston |
| Payments | Razorpay Subscriptions: `/api/billing/*` (subscribe, verify, sync, cancel, webhook) |

## Plans and payments

- Limits are enforced in the database (`supabase/migrations/0002_plans_and_limits.sql`): `match_heartbeat` returns
  `guest` for anonymous accounts and `limit` after 7 matches unless `is_subscribed()` is true.
- Only the server writes the `subscriptions` table (service role), after it checks Razorpay's signature.
- Flow: `/api/billing/subscribe` creates (or reuses) a subscription → Razorpay Checkout → `/api/billing/verify`
  checks the payment signature and turns on Pro. Renewals and cancellations arrive by webhook
  (`/api/billing/webhook`), and `/api/billing/sync` re-reads the subscription when a page loads, so a missed webhook is fixed.
- Cancelling stops renewals; Pro stays on until the end of the paid month.
- Going live: finish Razorpay KYC, switch to live keys, create the plan in live mode, and add the webhook in live mode.

## How the judge works

`POST /api/run` (signed-in users only, about 12 runs per minute each):

1. Checks the sign-in token and the request (problem, language, code size, custom tests).
2. Wraps the user's function in a small program for the language that reads all tests from stdin and prints each result.
   TypeScript is turned into JavaScript on the server first; JS/TS syntax errors are reported without running anything.
3. Runs it on a code runner:
   - If `PISTON_API_URL` is set, your own [Piston](https://github.com/engineer-man/piston) server is used.
   - Otherwise the free paiza.io API is used, with Wandbox as fallback, retries with short waits, and a
     friendly "runner is busy" message if every attempt fails.
4. Compares every output with the expected answer (exact, any order, float tolerance, or a custom checker).
5. Saves submissions (Submit only) so the dashboard and "solved" marks work.

All tests of one run execute in one program within about 1 second, so slow algorithms get "Time Limit Exceeded".

## Run it locally

Requirements: Node.js 18.18 or newer and a Supabase project.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

### Supabase setup

1. Create a project at https://supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_plans_and_limits.sql`,
   then `supabase/seed/problems.sql`.
3. Authentication → Sign In / Providers: turn on **Anonymous sign-ins** (guest mode) and **Email**.
   Turning off "Confirm email" lets people sign up without waiting for an email.
4. Authentication → URL configuration: set the Site URL to your domain and add `http://localhost:3000/**`
   and `https://your-domain/**` to the redirect URLs.
5. Copy the project URL, the anon key and the service role key into `.env.local`.
6. Email codes: Authentication → Emails → SMTP settings: add your own SMTP server (the built-in sender only
   reaches project team members). A Gmail account works: host `smtp.gmail.com`, port 465, the Gmail address
   as user and sender, and a Google app password (needs 2-Step Verification), about 500 emails a day.
   Then edit the **Magic link** and **Confirm signup** templates so they show the code with `{{ .Token }}`,
   and set the OTP expiry (Authentication → Providers → Email) to 600 seconds.

### Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Saves submissions and rate-limits runs. Never expose it. |
| `NEXT_PUBLIC_SITE_URL` | browser | Public address, used for links and metadata |
| `PISTON_API_URL` | server | Optional: your Piston execute URL, e.g. `http://host:2000/api/v2/execute` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | server | Razorpay API keys (test or live) |
| `RAZORPAY_PLAN_ID` | server | The monthly Pro plan |
| `RAZORPAY_WEBHOOK_SECRET` | server | Secret of the webhook at `/api/billing/webhook` (events `subscription.*`) |
| `NEXT_PUBLIC_PRO_PRICE_INR` | browser | Price shown on the site (default 99) |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_CONTACT_ADDRESS`, `NEXT_PUBLIC_CONTACT_PHONE` | browser | Shown on the contact and policy pages (legal name must match your Razorpay business name) |
| `TURN_URLS` + `TURN_USERNAME` + `TURN_CREDENTIAL` (or `TURN_SHARED_SECRET`) | server | TURN relay for video on strict networks. Metered and Cloudflare are also supported, see `.env.example` |

## Problems

Problem definitions live in `data/problems/*.mjs`: statement, signature, reference solution and a test generator.

```bash
npm run problems   # validates every problem and writes public/problems/*.json,
                   # data/generated/tests.json (hidden tests) and supabase/seed/problems.sql
```

Statements and examples are public JSON files; hidden tests are only bundled into the server.

Smoke tests for the judge (they call the real code runner):

```bash
npx tsx scripts/smoke-solutions-types.ts      # every input/output type in all 5 languages
npx tsx scripts/judge-smoke.ts two-sum        # reference solutions for matching problems
```

## Scaling notes

- The free runners are shared public services with rate limits. For many users, run your own Piston
  (`docker run -d -p 2000:2000 ghcr.io/engineer-man/piston`, then install the languages) and set `PISTON_API_URL`.
- Video is peer to peer. Some networks block direct connections; the TURN relay from `/api/turn` covers them.
  The live site uses the free ExpressTURN plan (port 3478). For heavy use, move to a paid relay or your own coturn.

## Project layout

```
app/                 pages and API routes (/api/run, /api/health)
components/          UI: editor, workspace, chat, video, problem list, dashboard…
lib/                 Supabase client, auth, problem loading, judge client, helpers
lib/collab/          room connection (Yjs over Realtime) and the Monaco binding
lib/rtc.ts           WebRTC video call
lib/runner/          server judge: harness per language, runners, comparison
data/problems/       problem definitions (source of truth)
supabase/            database schema and seed data
```
