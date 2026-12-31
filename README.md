# EMBERFALL — Orbital Intercept

A free arcade space shooter that runs in your browser. Something came through the Kuiper Gate, and you're the last ship between it and the orbital yard.

[![Play now](https://img.shields.io/badge/Play%20now-emberfall--game--two.vercel.app-ff8a2b?style=for-the-badge)](https://emberfall-game-two.vercel.app/)

**Play now: https://emberfall-game-two.vercel.app/**

Current release: **v4.32.0** (2026-11-16). See [what's new](#whats-new-in-v4320).

[![CI](https://github.com/FahadIbrahim93/emberfall/actions/workflows/ci.yml/badge.svg)](https://github.com/FahadIbrahim93/emberfall/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![pilots](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FFahadIbrahim93%2Femberfall%2Fmain%2Fdocs%2Fstats.json&query=%24.pilots&label=pilots&color=ff8a2b)](https://emberfall-game-two.vercel.app/stats.html)
[![runs](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FFahadIbrahim93%2Femberfall%2Fmain%2Fdocs%2Fstats.json&query=%24.runs&label=runs&color=ff8a2b)](https://emberfall-game-two.vercel.app/stats.html)

The two counters above are the public worldwide mirror, refreshed daily by
`.github/workflows/stats.yml` into [`docs/stats.json`](docs/stats.json) with
`tools/stats-snapshot.mjs` (anon key, read-only). They are not a hand-typed
figure that ages in place.

<p align="center">
  <img src="docs/screenshots/gameplay.png" alt="EMBERFALL gameplay: the corridor, hostile fire and the HUD" width="720">
</p>

No install and no account needed. Art, music and sound are generated in code at runtime, so there are no asset files and nothing to compile before play: `index.html` runs from disk. Release packaging (`npm run build:site`, `npm run build:portal`) copies and hashes the files; it does not build the game. After the first visit it plays offline.

## Features

- **Five ships** with different trade-offs, including WRAITH, the gate-recovered hull, and SERAPH with its continuous cutting lance.
- **Four modes:** Endless, Boss Rush, the Daily Gauntlet (one seed for everyone, each UTC day) and the Solar Tour (eight worlds, Mercury to the Kuiper Gate).
- **Scoring that pays for nerve:** graze bullets, chain combos, and pick a boon after each boss.
- **A hangar worth coming back to:** five bays (Ship, Systems, Arms, Style, Yard) around your docked ship. Choose a weapon pattern and its mods, fit modules and a frame doctrine per hull, save up to three presets, and work through three daily contracts. Paints, sigils, mastery finishes and kill plaques are still there.
- **You see it before you pay for it.** Tapping an item shows what it changes against your current fit and a "Buy" button. Nothing is spent on a single tap.
- **Fair boards.** New gear is capped at the existing power ceiling on Endless and Tour, and never flies on the Daily Gauntlet, Boss Rush or flight school. Each run's loadout code is shown on the boards and the stats page.
- **Accessibility options:** four colour palettes, reduced motion, left-handed and large touch layouts, high-visibility bullets.
- **Global and daily leaderboards.** Play as a guest with no account, or create one with your email and a password, confirm the email, and pick a callsign. Your Endless and Daily runs then post to the worldwide boards, which list registered pilots only. Email accounts, guest play, and Google sign-in when the Supabase project has that provider enabled (the button only appears when it is). Sign in with X is not in the product today.
- **Installable PWA** that works offline.

## Controls

| Action | Keys |
|---|---|
| Move | `WASD` or arrow keys |
| Fire | `Space` (or turn on autofire in Settings) |
| Dash | `Shift` |
| Pulse | `E` or `Q` |
| Pause | `P` or `Esc` |
| Mute / fullscreen | `M` / `F` |
| Touch | Drag anywhere to fly; firing is automatic. DASH and PULSE buttons sit bottom-right. |
| Gamepad | Detected automatically. |

## How it works

- The game is one `index.html` plus a handful of plain JavaScript modules in `js/`, drawn on a 2D canvas. No framework, no bundler.
- It's hosted as static files on Vercel. Production promotion is explicit; green `main` CI publishes its tested artifact to [GitHub Pages](https://fahadibrahim93.github.io/emberfall/). See the [deployment procedure](docs/DEPLOYMENT.md).
- Accounts and boards run on Supabase (project `rgmbexmodebegllahotc`). Row-level security is on, the tables accept no direct writes. Game-over runs use the additive `submit_run_v2` receipt RPC (stable run id, launch-bound day, idempotent Daily acknowledgement); `submit_score` remains the compatibility path for direct/legacy posts, alongside `set_callsign`. Scores are bounds-checked and rate-limited (6 a minute, 300 a day per player). Only registered accounts can post, and the public views leave out anonymous sessions. Guests keep their scores on the device.
- Scores aren't replayed on a server, so a determined cheater could still post a fake score within bounds. Boss Rush, offline play and portal builds keep scores on the device.

More detail in [ARCHITECTURE.md](ARCHITECTURE.md) and [docs/LEADERBOARD-AND-ACCOUNTS.md](docs/LEADERBOARD-AND-ACCOUNTS.md).

## Local development

Open `index.html` in a browser, or serve it the way Vercel does so the service worker can install:

```bash
node tools/serve-static.mjs --port 8080   # static files only, same headers as vercel.json
```

A local copy talks to the same Supabase project as the live site (only the publishable key ships, in `js/mirror-public.js`). To try schema changes, apply `supabase/migrations/` to your own project and point `js/mirror-public.js` at it.

Tests need Node 22 or newer:

```bash
npm ci
bash check.sh             # syntax, types, shipped-sim digest
npm run typecheck         # tsc --noEmit over packages/sim (also in check.sh)
npm run test:parity       # steps the shipped inline core headlessly
node deadscan.js --check  # dead code and load order
npm run test:sim          # Vitest: one simulation — the facade over the shipped core
npm run test:coverage     # the same suite with a coverage report (not gated)
npm run test:browser      # Playwright
npm run test:sql          # executable Supabase migration-chain regression (PGlite)
npm test                  # sim + browser + in-game self-test
```

You can also run the self-test in the page with `index.html?selftest` (75 checks).

CI runs these checks on every push to `main`. Currently that is 106 browser tests, 78 simulation tests (all driving the shipped inline core through `packages/sim`, plus per-tick parity against it), 69 release tests (including 12 SQL migration tests) and 75 in-game checks.

For web game portals, `npm run build:portal` writes `dist-portal/` and `dist-portal.zip`. Portal builds keep scores on the device. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Tech stack

- Vanilla JavaScript, HTML5 canvas, Web Audio
- Service worker and web app manifest for offline play
- Vercel for hosting (GitHub Pages as a mirror)
- Supabase Auth and Postgres, via vendored supabase-js (`js/vendor/supabase.js`)
- Vitest and Playwright for tests, GitHub Actions for CI

## Docs

- [ARCHITECTURE.md](ARCHITECTURE.md): module load order, state ownership, invariants
- [docs/sim-parity.md](docs/sim-parity.md): one simulation, the parity gates, and how to re-record them
- [docs/LEADERBOARD-AND-ACCOUNTS.md](docs/LEADERBOARD-AND-ACCOUNTS.md): accounts, boards and their limits
- [docs/DATABASE.md](docs/DATABASE.md): the Supabase schema
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): hosting, Supabase setup, portal builds
- [docs/ROADMAP.md](docs/ROADMAP.md): what's next
- [docs/adr/](docs/adr/): design decisions ([ADR 0004](docs/adr/0004-supabase-source-of-truth.md) is the current one)
- [CHANGELOG.md](CHANGELOG.md), [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md)
- [Press kit](docs/press-kit.md)

<!-- fun-curve:start (maintained by tools/fun-scoreboard.mjs — regenerate with --readme; do not hand-edit) -->
## The fun curve — the game, measured release over release

Every release, the repo's own instrumented play — the first-60-seconds audit (`tests/fun-audit.spec.js`) and the autopilot bot (`tests/fun-loop.spec.js`) — flies the game, and the numbers become a row here: how deep the bot flies, what it kills, how smoothly it runs. Best-wave counts the wave the bot REACHED in its 56-second headless flight — a depth probe, not a feat claim. Median-fps is environment-sensitive (CI's software renderer vs your GPU) — read the trend within a column, not the absolute.

Data: `docs/audit/fun-curve.json` (committed; one write-once row per version, written by `tools/fun-scoreboard.mjs` from the run's own artifacts). The raw artifacts are regenerated every run and stay git-ignored — only the distilled curve ships.

| Release | Date | Bot wave | Bot kills | Bot grazes | Combo × | Bot median fps | First-60s median fps |
|---|---|---|---|---|---|---|---|
| v4.30.0 "The Hangar" | 2026-11-11 | 2 | 25 | 5 | ×3 | 47 | 45 |
| v4.29.0 "Pilot Card" | 2026-10-23 | 3 | 27 | 4 | ×2 | 45 | 38 |
| v4.28.0 "Guest Pass" | 2026-10-23 | 2 | 25 | 4 | ×3 | 34 | 21 |
| v4.27.0 "The Same Ladder" | 2026-10-19 | 2 | 23 | 1 | ×2 | 29 | 20 |
| v4.26.0 "The Open Gate" | 2026-09-30 | 2 | 20 | 3 | ×3 | 30 | 26 |
| v4.25.0 "The Listening Deck" | 2026-09-28 | 3 | 28 | 5 | ×2 | 47 | 45 |
| v4.24.0 "Signal" | 2026-09-28 | 2 | 15 | 1 | ×2 | 27 | 24 |
| v4.23.1 "The Fence" | 2026-09-28 | 2 | 17 | 2 | ×2 | 46 | 46 |
| v4.23.0 "Glasscockpit" | 2026-09-27 | 2 | 19 | 2 | ×2 | 27 | 21 |
| v4.22.2 "Open Surfaces" | 2026-09-27 | 2 | 20 | 6 | ×2 | 35 | 34 |
| v4.22.1 "The Recruiting Page" | 2026-09-27 | 3 | 27 | 4 | ×3 | 33 | 30 |
| v4.22.0 "The World Stage" | 2026-09-27 | 2 | 22 | 6 | ×2 | 27 | 21 |
| v4.21.2 "Always Reachable" | 2026-09-26 | 2 | 28 | 3 | ×3 | 25 | 23 |
| v4.21.1 "The Curve" | 2026-09-26 | 3 | 29 | 2 | ×2 | 39 | 23 |
| v4.21.0 "Proof of Play" | 2026-09-26 | 3 | 28 | 4 | ×2 | 46 | 48 |
| v4.20.0 "First Contact" | 2026-09-26 | 2 | 17 | 4 | ×2 | 24 | 48 |

<!-- fun-curve:end -->

## Release history

Full per-release notes live in [CHANGELOG.md](CHANGELOG.md), with what changed and when. Release numbers are not used as achievement claims.

The per-release fun curve (bot depth, kills, grazes, fps) is distilled from the repo's own instrumented play runs into [`docs/audit/fun-curve.json`](docs/audit/fun-curve.json), written by `tools/fun-scoreboard.mjs`. Median-fps is environment-sensitive — read the trend within a column, not the absolute.

## What's new in v4.32.0 — "One Simulation"

This is a reliability release. The game you play is unchanged: menus, hangar, Daily, and flight feel the same.

The tests now run the same simulation the game does, instead of a second copy that had already drifted. Checks that used to pass quietly when they had nothing to inspect now fail out loud. A Daily receipt test that broke every Sunday UTC is fixed.

Career saves stay on your device. There is no database change in this release.

Full notes are in [docs/releases/v4.32.0.md](docs/releases/v4.32.0.md) and [CHANGELOG.md](CHANGELOG.md). The previous release, [v4.31.0](docs/releases/v4.31.0.md), rebuilt the menus and Settings.

## What's new in v4.31.0

Settings and the rest of the menus now share one design. Settings is four labelled sections — Audio, Display, Controls and Accessibility — with a hint on every control, live slider readouts, and a Restore defaults that never touches your alloy, unlocks, saves or scores.

- Colourblind palettes restyle the menus, not only the playfield. Reduce motion is a setting, seeded from your device until you change it.
- What's new and Pilot data keep the keyboard inside the dialog. The pause action that actually returned to the title now reads "Leave to bridge".
- Opening Settings no longer jumps to the bottom: the heading, Restore defaults and Done stay on screen.
- Informational text is no smaller than 11 px.

The hangar from v4.30.0 is unchanged. Career saves stay on your device. There is no database change in this release.

Full notes are in [docs/releases/v4.31.0.md](docs/releases/v4.31.0.md) and [CHANGELOG.md](CHANGELOG.md). The previous release, [v4.30.0 "The Hangar"](docs/releases/v4.30.0.md), rebuilt the hangar around the docked ship.

## License

MIT. See [LICENSE](LICENSE).

Made by Hope Theory. Fonts: [Michroma](https://fonts.google.com/specimen/Michroma) and [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch), both SIL Open Font License 1.1, self-hosted in `fonts/`.
