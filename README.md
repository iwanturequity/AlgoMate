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
- **Guest mode**: start with just a name. Guests can add an email later and keep their progress.
- **Dashboard**: solved count by difficulty, acceptance rate, recent sessions and submissions.

## Tech stack

| Part | Choice |
| --- | --- |
| App | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS |
| Data and auth | Supabase: Postgres with row-level security, RPC functions, anonymous + email sign-in |
| Live sync | Supabase Realtime private channels (broadcast + presence) carrying Yjs updates |
| Video | WebRTC with "perfect negotiation"; Google STUN, optional TURN |
| Judge | `/api/run` on the server: paiza.io → Wandbox fallback with retries, or your own Piston |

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
2. In the SQL editor, run `supabase/migrations/0001_init.sql`, then `supabase/seed/problems.sql`.
3. Authentication → Sign In / Providers: turn on **Anonymous sign-ins** (guest mode) and **Email**.
   Turning off "Confirm email" lets people sign up without waiting for an email.
4. Authentication → URL configuration: set the Site URL to your domain and add `http://localhost:3000/**`
   and `https://your-domain/**` to the redirect URLs.
5. Copy the project URL, the anon key and the service role key into `.env.local`.

### Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Saves submissions and rate-limits runs. Never expose it. |
| `NEXT_PUBLIC_SITE_URL` | browser | Public address, used for links and metadata |
| `PISTON_API_URL` | server | Optional: your Piston execute URL, e.g. `http://host:2000/api/v2/execute` |
| `NEXT_PUBLIC_TURN_URL`, `NEXT_PUBLIC_TURN_USERNAME`, `NEXT_PUBLIC_TURN_CREDENTIAL` | browser | Optional TURN relay for video on strict networks |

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
- Video is peer to peer. About 10–20% of networks block direct connections; add a TURN server
  (for example coturn or a hosted TURN service) through the `NEXT_PUBLIC_TURN_*` variables.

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
