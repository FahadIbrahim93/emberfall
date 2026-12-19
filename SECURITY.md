# Security policy

## Supported versions

Only reviewed releases from `main` are supported. Main CI tests one release artifact before Pages publication. Vercel production promotion is explicit and requires staged artifact verification; see [Deployment](docs/DEPLOYMENT.md).

## Reporting a vulnerability

Please report privately through a [security advisory](https://github.com/FahadIbrahim93/emberfall/security/advisories/new) (Security → Report a vulnerability) rather than a public issue. Include steps to reproduce and the affected file, URL or RPC. Expect an acknowledgement within a few days.

## What runs in production

The live game is static files on Vercel plus Supabase project `rgmbexmodebegllahotc` for accounts and boards. There is no game server.

- **Auth:** Supabase Auth with email and password, an emailed confirmation, and Google OAuth. The Google button is only rendered when the Supabase project reports the provider enabled (`/auth/v1/settings`), so the capability ships but stays invisible until it is configured. Guests don't get an auth user, and the RPCs and public views refuse anonymous sessions. Sign in with X is not offered; an earlier pull request (#26) landed and was later reverted.
- **Writes:** row-level security is on for `profiles` and `player_scores`, and `anon`/`authenticated` have no INSERT, UPDATE or DELETE grants. The write paths are `SECURITY DEFINER` functions: `submit_run_v2` (run receipts), `submit_score` (compatibility) and `set_callsign`, which live in a schema the API doesn't expose and are called through RPC wrappers.
- **Limits:** callsigns are 3-16 characters from `[A-Za-z0-9_-]`, unique ignoring case. Scores must be 1 to 10,000,000. Each player can post 6 runs a minute and 300 a day.
- **Reads:** the public views `leaderboard_global`, `leaderboard_daily` and `deck_stats`, all `security_invoker`.
- **Keys:** only the publishable key ships, in `js/mirror-public.js`. The service role key is never committed or used by the game.
- **Headers:** `vercel.json` sets nosniff, a referrer policy and CSP, and allows framing only from this site and `bountyboard.gg` (apex, `www` and subdomains). GitHub Pages can't set `frame-ancestors` or other custom response headers.

### Known limits

Scores are bounds-checked and rate-limited, not replayed on a server. A determined player can post a fake score within bounds. We don't claim otherwise.

There is no self-hosted server. The old Node + SQLite "command deck" was removed in [ADR 0005](docs/adr/0005-remove-self-hosted-deck.md); Vercel serves static files and Supabase is the only backend.
