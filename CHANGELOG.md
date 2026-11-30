# Changelog

Notable changes to EMBERFALL. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [4.32.1] — 2026-11-30 "Clean Codes"

A security fix: a pasted save code could run script in the page, under the production CSP. Release notes: [docs/releases/v4.32.1.md](docs/releases/v4.32.1.md). No database change; existing saves import unchanged.

### Save codes are data, not markup
- **The hole.** `doSaveImport` writes a code's `meta` and `boards` to storage
  as given. Three renderers then concatenated a field from that data straight
  into `innerHTML`: the local board's wave (`pad2(r.w || 1)`), the tour wall's
  sealed-world wave (`META.tourRecords['w' + i]`) and the sky log's wave
  (`pad2(e.w)`). A crafted code with `<img onerror=…>` in one of those fields
  ran on import and on every later visit, because `script-src` allows
  `'unsafe-inline'` and inline handlers count.
- **Coerced as it loads.** `loadBoard` rebuilds every row through
  `cleanBoardRow`: `s` must be a finite score, `w` becomes an integer wave,
  `n` is text capped at 16, and `k`, `p` and `f` are kept only when they name
  a real hull, a real paint or a well-formed loadout code. `loadMeta` keeps
  only `w<n>` tour records with positive integer waves, and rebuilds each
  sky-log row with typed fields.
- **Coerced where it renders.** The board, tour wall and sky log waves are
  coerced to integers again at the sink. The pilot-dossier rank and the feat
  progress counters, which reached the page uncoerced too, now go through
  `Math.trunc` and `fmt`.

### The innerHTML gate reads every operand
- `deadscan --check` used to pass any sink whose expression contained `esc(`
  anywhere, so an escaped callsign beside a raw wave passed. The new
  `tools/xss-audit.js` checks each operand beside a `+` (inside map callbacks,
  ternary arms and groups), the sink's own value, and the return values of the
  markup helpers it trusts (`rowHtml`, `moreHtml`, `avIcon`, `fitChip`). A
  member read or index on data is a finding.
- The allowlist names exact operands, each with a review date and the reason
  no outside string can reach it (12 entries, all repo constants). An entry
  that stops matching fails the gate. The stale `rowHtml(r2, i, '[DW]')` entry
  is gone.
- `tools/deadscan-xss.test.mjs` proves the gate on the real sinks before and
  after the fix, and on a repo copy with the board sink reverted.
  `tests/save-import-hostile.spec.js` imports a code with markup in every
  field and requires no element with `onerror`; real v3 codes and a v4 export
  round trip still restore.

Service worker cache `emberfall-v4.70`. No player-facing flight or menu change. No database change. Tests at release: 108 browser, 78 simulation, 67 release and 75 in-game checks.

## [4.32.0] — 2026-11-16 "One Simulation"

The tests now run the same simulation the game plays ([PR #118](https://github.com/FahadIbrahim93/emberfall/pull/118)), the copy and coverage gates fail loudly instead of skipping ([PR #120](https://github.com/FahadIbrahim93/emberfall/pull/120)), and a Sunday-only Daily receipt assertion is fixed ([PR #124](https://github.com/FahadIbrahim93/emberfall/pull/124)). Release notes: [docs/releases/v4.32.0.md](docs/releases/v4.32.0.md). No database change; existing saves are untouched.

### Daily receipt tests
- The same-day follow-up run that asserts a reward of `0` used wave 20, which earns Sunday's Solar Guard (800) because payouts use wave or score. Its wave is now 15, under every remaining daily threshold ([PR #124](https://github.com/FahadIbrahim93/emberfall/pull/124)).

### The gates check themselves
- **`package.json` states its licence.** `"license": "MIT"` now agrees with
  `LICENSE`; before, npm metadata and tooling saw no licence at all, and the
  copyguard licence check only rejected a *contradiction*, never a silence.
- **copyguard can no longer go inert.** A derived check that finds no claim to
  inspect is a failure, not a skip — the module-count and provider patterns had
  both been matching nothing while the gate printed a clean pass. Each new
  guard is proved by `tools/copyguard.test.mjs`, which mutates a fixture copy
  once per check (a wrong module count, a reworded sentence, an unqualified
  "no build step", an invented provider, a shipped provider removed from the
  README, third-party text appended to `LICENSE`, a disagreeing manifest
  licence, a stale version, a stale test count) and requires every mutation to
  exit 1 naming its file. `npm run test:release` runs it.
- **Coverage prints its denominator.** `check.sh` logs
  `COVERAGE: statements n% (covered/total) · branches … · functions … ·
  lines …`, so no percentage this repo quotes can appear without the size of
  what it measures. Reported, never gated.

### The simulation seam is closed — one simulation
- **The duplicate simulation is deleted.** `packages/sim/src/*.ts` was a
  1,180-line re-implementation of catalog/combat/boss logic that the game never
  imported, and it produced a different game (0 points / 0 kills against the
  shipped core's 200 / 4 on the shared scenario). It is gone. `packages/sim`
  is now a typed facade over the bytes `index.html` executes, loaded headlessly
  by `packages/sim/host/env.mjs` in a Node `vm` with stub DOM/canvas/audio.
  The game and the tests run the same simulation, and `index.html` still plays
  from `file://` with no build: eight classic scripts in the same order, then
  the inline core, unchanged.
- **Parity is an equality gate, not a ratchet.** `tools/parity.test.mjs`
  compares the shipped core's 900-tick digest and a committed **per-tick hash
  chain** against `tools/parity/shipped-baseline.json`, naming the first
  divergent tick. `packages/sim/tests/parity-shipped.test.ts` drives every
  golden twice — through the facade and through a raw `stepGame` loop with no
  facade code in the path — and requires identical per-tick chains and final
  digests. `tools/parity/cross-sim-baseline.json` records one digest on both
  sides (`520|1|6|0|0|3|2|2|292.235|812.040|6|5|0`, chain `ba9ab8b8`), and
  `node tools/parity/sim-digest.mjs --write` refuses to record a disagreement.
- **Re-recorded deliberately, and why.** The scenario now states its contract
  (autofire off, `R`/`FX` reseeded) so both paths are comparable — that moved
  the shipped chain from `007c6be8` to `ba9ab8b8`. The three goldens were
  regenerated from the shipped core (`version: 3`) and now carry `chain` and
  `tickChain` so drift names a tick.
- **No test was deleted or weakened to agree.** Where the copy had invented
  mechanics, the assertion now states the game's: a boss is `boss: true`,
  `state: 'boss'`, with health on its nodes (no `bossId`/`hp`/`enter`); the ram
  holds then leaves rather than diving at 4 s; the sniper's bolt has left the
  screen by the time an old assertion looked for it (an emitted-shot counter is
  used instead); the splitter has no timer split; the orbiter fires one volley;
  `startWave(5)` queues rather than spawning instantly; and seed divergence is
  asserted over 1,200 ticks because 480 straight ticks contain no RNG event.
- **The gate was proved to bite.** Changing player bolt speed `1020 → 980` in
  `firePrimary` failed `node --test tools/parity.test.mjs` with
  `shipped per-tick state diverged at tick 95`, and turned the parity suite
  from 17 passed to 4 failed; restoring it returned both to green.
- **Types are a gate.** `npm run typecheck` (`tsc --noEmit`, `strict`) covers
  `packages/sim/src` and runs from `check.sh`. This repo had no typecheck step.
- **Coverage has a number, and it is honest about its denominator.**
  `npm run test:coverage` reports 98.05% statements / 82.14% branches / 92.85%
  functions / 98.87% lines over the facade (report only; not a gate). The
  simulation itself is inline JavaScript and cannot be instrumented by v8 here;
  its cover is the per-tick parity and golden gates.

### Documentation truth pass
- README and ARCHITECTURE said five modules load before the inline core; it is
  eight (`mirror-public`, `cloud` and `hangar` were missing from the list).
- "No build step" is now stated as what it is: nothing to compile to play;
  `build:site` and `build:portal` package and hash the files.
- The account copy now matches the client: Google sign-in ships and appears
  when the Supabase project enables it, alongside email and guest play.
- `LICENSE` is pure MIT again; the font and vendored-code notices moved to
  `THIRD_PARTY_NOTICES.md`, so GitHub stops reading the licence as
  NOASSERTION.
- `tools/copyguard.js` now derives these claims from the files that own them:
  the module count from `index.html`, the build-step wording, the auth
  providers from `js/cloud.js`, and the licence from `LICENSE`.

Service worker cache `emberfall-v4.69`. No player-facing flight or menu change. No database change. Tests at release: 106 browser, 78 simulation, 58 release and 75 in-game checks.

## [4.31.0] — 2026-11-14

The menu and settings overhaul ([PR #111](https://github.com/FahadIbrahim93/emberfall/pull/111)), a render pass ([PR #114](https://github.com/FahadIbrahim93/emberfall/pull/114)), and a settings-open fix. Release notes: [docs/releases/v4.31.0.md](docs/releases/v4.31.0.md). No database change; existing saves are untouched.

### Menu and settings — v4.31.0
- **One UI layer.** New `css/ui.css` owns the shell's tokens, primitives and
  the settings layout, loaded after the app styles so it is the single place a
  button, tab, switch or card is defined. `tools/ui-audit.js` (in `check.sh`)
  guards the promises: every custom property resolves, no hardcoded ember in
  the system layer, no text under 11 px, `!important` only in the
  reduced-motion override, every modal surface registered in the focus stack.
- **Colourblind palettes reach the menus.** Accent tints are now derived from
  the live palette with `color-mix()`, so Ember, High contrast, Deuteranopia
  and Tritanopia restyle the chrome instead of only the playfield. The Visual
  style control shows a two-tone swatch per palette.
- **Settings rebuilt.** The flat 24-control grid is four sections — Audio,
  Display, Controls, Accessibility — with 56 px rows, a one-line hint per
  control, live percentage readouts on every slider, and **Restore defaults**
  (confirmed, and it never touches alloy, unlocks, saves or scores).
  `CFG_DEFAULTS` is captured before `loadCfg()`, and reset replays the same
  `SETTING_PAINTS` contract `boot()` uses.
- **Segmented controls are real radiogroups.** Difficulty, visual style,
  quality, frame cap and sky traffic expose `role="radio"` with
  `aria-checked`, roving tabindex, arrow keys and Home/End. They also wrap in a
  grid, so five difficulty names are no longer crushed into one column. A
  wrapping row no longer leaves an empty painted cell.
- **Reduce motion is a setting.** `CFG.reduceMotion` seeds from
  `prefers-reduced-motion`, and the switch stills menus, sky drifts and the
  dock through a class-based mirror of the media query.
- **One modal stack.** `js/input.js` owns Escape and Tab for every dialog.
  What's new and Pilot data previously had no focus trap — Tab escaped to the
  page behind them — and are now trapped and Escape-closable. The boon draft
  and game over stay non-dismissable by design.
- **Readability floor.** The shell's informational layer is raised to 11 px or
  more (it had 79 declarations under 0.7 rem, down to 7.4 px), `--dimmer` is
  retired as a text colour (2.6:1) in favour of `--ink-3` (~6.6:1), and
  switches, segments and tabs meet the 44 px target rule.
- **Settings opens at the top.** Opening Settings focused Done, which scrolled
  Audio off the screen on a phone and on a typical desktop. The heading,
  Restore defaults and Done now stay in view; only the section list scrolls.
- **Fixes.** `--good` was used by the Tour wall and never declared, so sealed
  worlds lost their caption colour; `--text` was a third name for ink. The
  pause action labelled "Leave to hangar" actually returned to the title and
  now reads "Leave to bridge".

### Render
- Palette colour conversion (`rgbOf`) is memoized, and hostile-fire drawing
  batches its outline, core and ring passes instead of changing canvas state
  on every bullet ([PR #114](https://github.com/FahadIbrahim93/emberfall/pull/114)).

### Tooling
- Playwright 1.65.0 ([PR #112](https://github.com/FahadIbrahim93/emberfall/pull/112)).
- `@electric-sql/pglite` 0.5.16, used only by the SQL tests
  ([PR #113](https://github.com/FahadIbrahim93/emberfall/pull/113)).

Service worker cache `emberfall-v4.68`. A Playwright case covers the
settings-open layout at 390×844 and 1440×900, on top of the settings
radiogroup, slider and Restore defaults cases from #111. Tests at release:
106 browser, 61 simulation, 47 release and 75 in-game checks.

## [4.30.0] — 2026-11-11 "The Hangar"

The hangar overhaul (epic #100, PR #109), together with the v4.29.1–v4.29.9 patch work below, which had not yet been collected under a dated heading. Release notes: [docs/releases/v4.30.0.md](docs/releases/v4.30.0.md).

### Hangar overhaul — v4.30.0
- **Five bays.** The single 3,760 px hangar page becomes Ship · Systems · Arms · Style · Yard around the docked hull, with a sticky command bar (bay strip, Back, Test range, Launch) that stays in view at 390×844, 768×1024 and 1440×900. The strip is an arrow-key tablist (#101).
- **Flight sheet and compare.** The stage shows the stats the current fit launches with, computed by running `configurePlayer()` on a scratch copy, so the panel cannot drift from the game. Hovering or focusing any item shows current against selected; phones get a one-line delta above the bar. A "next goal" line names the next affordable or nearest item.
- **Purchase feedback.** Counter tick and delta chip, a dock flare, the unlock sound and `navigator.vibrate` through `buzz()` (haptics setting and reduced motion respected). After a purchase of 1,500 alloy or more the hangar offers a save-code backup, once a day.
- **Fixes.** Hull stat bars rendered 0 px tall (`.hull b` overrode `.bars i b`); dock refit tags are 44 px targets; refit rows now state exact numbers ("Now +14% damage, launch tier 2 · each level +7%"). The save-code field was always `readonly`, so Import could never accept a pasted code; Import now unlocks it.
- **Armory** (#102). Spread, Rail, Scatter and Seeker, two mods each, plus three Seraph lenses (24,300 alloy in all). Each pattern is normalised at runtime so its composite output (half single-target, half crowd) equals Spread's at every ordnance tier, and no item may beat Spread on both axes. Volley preview and "Try in range", a single unscored range run with the selected pattern.
- **Contracts** (#103). Three daily objectives (easy, medium, hard) scaled by best wave, tier 0–6, paying 480–1,920 alloy a day including the full-board bonus. Boards are seeded by UTC day and tier, move forward only and allow one swap a day. Progress counts on Endless, Tour and Daily runs. A weekly yard order pays 700 once a week, and a weekly plate finish is on sale for 2,400.
- **Loadouts** (#104). Six modules (sidegrades priced in weakness, like sigils), a second slot for 5,000, a sigil per hull and three presets per hull.
- **Frame doctrines** (#105). Five hulls × three rows × two choices; rows open at hull mastery I, III and V (800 / 1,600 / 3,200 each).
- **Mastery cosmetics and Founder plate** (#106). M6–M10 add a dock decal, contrail shapes, an ACE hull title, a turning pad ring and a gold service-stripe finish. Careers with at least one run before this version receive a free Founder plate finish and a one-time note.
- **Fairness.** New gear never flies on the Daily, rush, flight school or the range. On Endless and Tour every stat gear touches is clamped to today's legacy ceiling (best hull, every refit, the strongest sigil), and a volley with added lanes is held under the stock top-tier composite. The compare panel says when a stat is capped.
- **Board transparency** (#107). Every scored run records `stats.fit`, a compact loadout code such as `v:rl.pn|sg:needle|m:trim,claw|f:1a2b3-` (Daily runs read `v:std`). Local boards, worldwide rows, `stats.html` and `pilot.html` show it. `supabase/migrations/20261112000000_standings_fit.sql` makes the public readers echo it. It is additive and was applied to production on 2026-11-11 after an owner-approved backup; older runs show no code.
- **Save.** Schema 2 adds keys only; v1 saves migrate losslessly (alloy, hulls, refits, paints, sigils, mastery, honor). Export writes v4 codes and v3 codes still import. "Reset progress" also clears the armory, modules, frames and contracts, and keeps paints, sigils, mastery, honor, standing and plate finishes.
- **Paid perks that never applied.** Four purchases did nothing in flight: Rampart set `GAME.bonusLives` and Glasswing set `GAME.livesOverride`, but `configurePlayer()` read neither. Needle set `P.pierce`, but no bolt ever carried it. The Mastery 2 dash charge was listed on the mastery row but not granted. Rampart now launches with one more life. Glasswing launches on one life, and gear cannot buy that back. Needle bolts pass through the first hostile they kill, on both the stock and the fitted fire path. Mastery 2 adds a charge on the hull that earned it. `GAME.rush` was also never set, so boss rush ran with sigils, mastery XP and gear despite its vanilla rule. It is now set for the whole rush run.
- **Hangar polish.** The dock's refit tags sit in two columns beside the hull, clear of the sprite and the service caption. Each names its refit and level ("Guns 3/5") instead of a bare number. Tab badges are dots that mark news: something newly affordable since you last opened that bay, or a contract reward ready to claim. They no longer show counts. The title screen's self-flying hull is no longer drawn behind the hangar. On phones the dock is letterboxed to 150 px and the flight sheet folds behind a toggle, so each bay's items start on the first screen. Compare and delta classes no longer collide with the shared `.up` row style.
- **No purchase on one tap.** Tapping or clicking anything unowned (hulls, refits, sigils, modules, the second slot, frames, armory items, paints, the weekly plate) opens an offer under it: the flight-sheet change against the current fit, the price, and a "Buy · N alloy" button that completes it. Tap the item again or press Cancel to close it. On phones the same summary appears in the strip above the command bar. Equipping something you own is still one tap, and donations keep their confirm dialog. "Try in range" is a full-width button under the volley preview at every size.
- Legacy refits and hulls keep their power and prices. New module `js/hangar.js` is listed in the service worker, the release payload and copyguard; `tools/econsim.js` reads its catalogs and fails if the contract faucet exceeds 2,000 a day.
- Regression coverage: nine in-game self-tests (75 in all: paid perks in flight, migration, economy, pattern parity, the Endless ceiling, the Daily/rush/school/range strip, the loadout code, reset, export/import), `tests/hangar.spec.js` (layout at three sizes, purchases in every bay, Endless vs Daily fire, v3 import through the UI, keyboard tablist, perks on a real launch, refit tags clear of the hull, tab dots, items above the fold, one tap never spends) and a standings SQL case for the echoed code. Cache generation `emberfall-v4.66`.

### Yard standing — v4.29.9
- The honor ladder no longer ends at Yardmaster. Every 25,000 alloy past the 100,000 ceiling is one standing rank (Steward → Yard Legend), and past Legend the ladder keeps counting stars, so a completed career always has a visible next goal (#48).
- Standing is derived from the existing donation ledger: no new counter, no migration, and nothing it buys touches a power key. Each even rank unlocks a plate finish (brass, verdigris, obsidian, aurum, legend ember) worn on the dock plate. The hull wardrobe is untouched, so its tested colorblind floor still holds.
- The hangar gains a standing block (rank, progress, the exact remainder to the next step, next finish) with the same in-game confirm as donations; the dock engraves the rank in the worn finish, and a pilot's own board row carries `◆<rank>` beside the honor mark.
- "Reset progress" keeps honor, standing and plate finishes, and now says so.
- Regression coverage: two in-game cases cover thresholds, stars, finish allowlisting, the cosmetic-only contract and reload/migration fallback for a finish above the held rank; `tests/standing.spec.js` covers the remainder donation and the legend star ladder; `tools/econsim.js` extracts the standing rungs into the generated shop totals. Cache generation `emberfall-v4.65`.

### Modal focus trap — v4.29.8
- Modal screens become focusable the instant they open: `.screen` no longer holds `visibility` behind its fade. A hidden dialog refuses `focus()` silently, so the synchronous Resume focus did nothing and the first Tab presses landed on `<body>` behind the pause panel. The confirm carried its own workaround; every surface now shares the immediate-visibility rule, and closing still keeps the delayed hide so the fade-out stays visible.
- `trapTab()` can no longer hand focus outside its dialog: if focus is missing before the press, or a focus attempt does not land inside, the default stays prevented and focus parks on the dialog itself.
- Regression coverage: the pause case asserts containment after **every** Tab and Shift+Tab press instead of only after the loop, and that the dialog holds focus the moment it opens. Cache generation `emberfall-v4.64`.

### Gate 2 standings — v4.29.7
- Add additive `standings_page` and `pilot_dossier` RPCs: watermark-frozen cursor pages, exact bigint scores as text, `source_mode` for the run that set each best, and competition ranks `1,1,3`. Indexes cover the best-run walk. `deck_stats` exposes `top_score_exact`.
- Point `stats.html`, `pilot.html` and the Global tab at those contracts. Retired `seasons` / `pilot_cards` / `board_standings` requests are gone. Until the owner applies the migration, clients keep reading `leaderboard_global` / `leaderboard_daily` without labelling folded Daily rows Endless.
- Posted run stats now carry paint so a best-run row can keep its hull and wardrobe. Hostile callsigns stay text and are never looked up.
- Regression coverage: PGlite walks 201 pilots with ties, mid-walk updates and bigint values (`tools/standings-sql.test.mjs`); Playwright covers dossier/source mode, exact scores, cursor paging and empty/error paths (`tests/standings-pages.spec.js`). Cache generation `emberfall-v4.63`. No live migration or production change is claimed here.

### Guest run handoff — v4.29.6
- Queue account-mode runs completed without a postable session, carrying the real run id, mode, launch UTC day, score and stats. Deliver the exact run after sign-in or callsign save through `submit_run_v2`, retain it on failure/offline, and remove it only after a truthy acknowledgement.
- Persist distinct pending runs and remove only the exact acknowledged `(owner, run_id)` record, so an older acknowledgement cannot delete a newer queued run. The ordinary post-failure path also keeps delivery intent.
- Make delivery single-flight and owner-scoped: a sign-in refresh and callsign save cannot post twice, and another account cannot claim the queued run. Explicit guest-launched runs remain local and are never queued.
- Regression coverage: packaged-browser cases prove the signed-out Daily post, acknowledgement-gated removal with retry, guest-mode exclusion, concurrent completion/delivery, multiple offline runs, and failed-post queueing. Cache generation `emberfall-v4.62`.

### Daily receipts — v4.29.5
- Add an additive `submit_run_v2` receipt RPC: a stable run id, launch-bound UTC day, exact score, validated stats, client-reported status and an idempotent acknowledgement. Replaying a run returns the original acknowledgement; conflicting reuse is refused; quota is charged only after deduplication.
- Award each Daily medal tier once per UTC day in a server ledger, preserving the existing thresholds, streak, flawless-week and Wardenfall calendar. Receipts are explicitly `client-reported`, never silently verified.
- Wire game-over posting to the receipt RPC with a legacy `submit_score` fallback; a duplicate finalization cannot post or pay twice. Local adoption settles each receipt against its own run acknowledgement: replaying the same receipt pays nothing, a late older receipt pays at most once and cannot rewind the streak, and a legacy local watermark never suppresses a new reward.
- Shared posting budget: `submit_run_v2` and `submit_score` both count `public.player_scores` (6/min, 300/day) under the same per-account advisory lock. An existing receipt is returned before any day-window check, so a lost-response retry still works after the day ages out. Private receipt tables have deny-by-default RLS and no `anon`/`authenticated` privileges. Scores and rewards stay client-reported.
- Regression coverage: the full migration chain runs in local PGlite with auth stubs (`tools/daily-receipts-sql.test.mjs`), including mixed-RPC quota, aged-ack replay and privilege assertions, plus browser cases for receipt adoption and the un-migrated fallback. Cache generation `emberfall-v4.61`.

### Release staging check
- Retry the staged Vercel live check for up to 60s when the deployment answers with a transient availability error (HTTP 404/429/5xx, timeouts). A just-Ready `--skip-domain` URL was failing the first fetch even though the tested bytes were already present. Content mismatches still fail immediately.

### HUD Best label on phones
- Keep the compact "Best" label visible on narrow phones (max-width 600px). Without it the device-local best sat unlabeled beside the pause button and read as a score counter frozen from launch (#92). The live score was never affected.
- Regression coverage: `tests/hud-best-label.spec.js` seeds a stored best, launches on phone viewports and checks the label is shown and the live score climbs from zero. Cache generation `emberfall-v4.60`.

### Confirm focus — v4.29.4
- After a confirmed donation or reset, restore keyboard focus only once the action has rerendered the hangar: cancellation and Escape return to the original trigger, an ordinary donation finds its rebuilt button, the final donation falls back to the hangar's launch control, and reset keeps its surviving button.
- The confirmation step opens on Cancel: its visibility no longer waits on the fade, so the cancel/Escape path moves focus into the dialog and back instead of passing without leaving the trigger.
- Regression coverage: `tests/confirm-focus.spec.js` covers ordinary and final donations, cancel, Escape, reset and keyboard continuation, with initial-focus assertions in every path. Cache generation `emberfall-v4.59`.

### Portal Boards — v4.29.3
- Wire Boards, shared sheet navigation and keyboard focus independently of accounts, so the packaged portal works without `cloud.js`.
- Hide unavailable account/sign-in/install controls in standalone, query and framed portal modes. Local All-time reads its main board even after Daily or Rush; saved Daily runs have an explicit local label.
- Keep hosted account navigation on the same sheet, with inline navigation as a compatibility fallback for an older cached controller. Cache generation `emberfall-v4.58`.

### Guest posting choice — v4.29.2
- Respect the saved guest choice even when a registered account remains signed in. Run posting and guest-best transfer stay paused through reloads, auth refreshes and changes from other tabs.
- Profile exposes an explicit "Use account for future runs" action; opening accounts or boards never resumes posting. Runs launched as guests stay local after resumption.
- Keep choices in memory when storage is blocked; a new page defaults to local-only posting if the choice cannot be read. Title/result copy reflects the posting state.
- Cache generation `emberfall-v4.57`. Pending-run outbox delivery and acknowledged-transfer idempotency remain separate repairs.

### Daily repair — v4.29.1
- Derive Daily world/hazard selection from its gameplay seed; cosmetic randomness no longer selects a different world for the same day.
- Capture the UTC day once at launch and retain its mutator, encounter schedule, Sunday rules and guide across midnight.
- Daily ghosts carry their launch day; incompatible-day and unbound legacy tapes are retained until replaced, but are not raced. Main-mode ghosts are unchanged.
- Cache generation `emberfall-v4.56`. Server submission-day attribution and Daily reward acknowledgement remain pending RPC repairs.

### Sign-in
- Email code flow: 6-digit one-time-code input (auto-verifies), "Code sent to … · Change", Resend with a 60 s cooldown, plain-language errors for rate limits, unconfirmed email, wrong password, expired code and offline. A pending code survives reload for 15 min. Verify falls back to the signup token type, so new users' confirmation codes work too. Unconfirmed password sign-in resends the code automatically.

### Mobile UX
- Phone title fits one screen (360–412 px): profile chip top-left, Boards/What's new/Settings icons top-right, logo scales with clamp(), mode grid, one large Launch in the thumb zone. No horizontal overflow.
- Touch HUD: Dash bottom-right (76 px) with a cooldown ring and charge badge, Bomb diagonal with a count badge, pressed states, safe-area insets, mirrored in lefty mode, timer moved off the play area. Desktop is unchanged.
- SW cache v4.54. Spec: docs/specs/mobile-ux-v2.md.

### Security
- CSP: `connect-src` limited to the Supabase project (was any `https:`); unused Google Identity script/style/frame sources removed; `frame-src 'none'`, `worker-src`/`manifest-src 'self'` added. Google sign-in is a redirect and is unaffected.
- `npm audit fix`: dev dependency `source-map-js` advisory resolved.

### Fixed
- Arcade: Reset progress and Donate to the yard ask with an in-game confirm. Framed players block `confirm()`, so those buttons did nothing on the Bounty Board. SW cache `emberfall-v4.55`.
- Accessibility: pinch-zoom is no longer disabled (`user-scalable=no`, `maximum-scale=1` removed; axe `meta-viewport`). Menus use `touch-action:manipulation` so fast taps don't zoom.
- Service worker: removed a dead `/api/` bypass left from the old server; cache `emberfall-v4.53`.

### Docs / tooling
- Accounts v2 spec marked shipped (v4.29.0). Dependabot config for npm and GitHub Actions. Dead GSI rewrite removed from `tools/build-portal.sh`.

## [4.29.0] — 2026-10-23 "Pilot Card"

### Fixed
- Phones: the title screen could not scroll (`#s-title{overflow:hidden}` beat `.screen{overflow-y:auto}`), so the account panel and boards below the menu were unreachable unless "desktop site" was on.
- Returning visitors could run old `js/*.js` against a new `index.html`: scripts are now network-first in the service worker.

### Added
- Title pilot chip (avatar, callsign or "Guest · Sign in") and a Boards button, above Launch.
- Passwordless sign-in: an email with a magic link and a code (`signInWithOtp` / `verifyOtp`); password sign-in kept under "Use a password instead".
- Google sign-in button, hidden until the provider is enabled in Supabase.
- Profile: ship-icon avatar (`set_avatar`, `20261023000300_profile_avatar.sql`), all-time best, rank, today's best, runs posted.
- Guest best carried to the board once on the first callsign save.
- Daily / All-time board tabs, avatars on rows, and a pinned "your rank" row.
- Mobile: 44 px targets, 16 px inputs, safe-area padding, inputs scroll clear of the keyboard.

### Changed (menu polish)
- Sign-in, profile and boards open in one modal sheet (bottom sheet on phones, centered dialog on tablet/desktop) with a close button, Esc, scrim tap and a focus trap; the Global tab keeps the same content.
- One button system (primary / secondary / ghost / destructive) with hover, focus, active, disabled and busy states; inset focus rings that survive the clipped corners; 44 px minimum targets.
- Spacing and type tokens; labelled form fields; profile stats as four tiles; boards as an aligned table (rank, pilot, score, wave) with tabular numbers, thousands separators, loading skeleton, empty and error states.
- Service worker cache `emberfall-v4.52`.

## [4.28.0] — 2026-10-23 "Guest Pass"

### Added
- Play as a guest with no account. Guest runs save on the device, and the game-over screen offers "Sign up to post this score".
- Email and password accounts, with email confirmation when the project requires it. A new account picks its callsign on first sign-in.
- A title-screen account strip showing whether you're a guest or signed in.

### Changed
- The worldwide boards list registered pilots only. `set_callsign` and `submit_score` refuse anonymous sessions, and the public views hide rows owned by anonymous users (`20261023000200_registered_only_boards.sql`).
- Sign-in no longer uses email magic links or anonymous guest sign-in.

### Removed
- The dormant command-deck client: the settings account panel (deck address, deck sign-in, Google sign-in, account management, save vault), the LAN play panel, the game-over feedback box and duel send, the deck season and duel boards, and the remote-deck code in `js/net.js` (address handling, health probe, deck requests, cloud-save merge, score outbox, funnel pings). `js/net.js` now only renders the Global tab from the public views. The in-game self-test drops the 14 checks that covered that code (63 remain).


### Added
- Worldwide accounts and boards on Supabase (project `rgmbexmodebegllahotc`): guest or email sign-in, a callsign, runs posted through the `submit_score` RPC, and Global/Daily boards read live. Local scores, offline play and portal builds are unchanged.

- Player accounts with callsigns and global and daily leaderboards, live on https://emberfall-game-two.vercel.app (#25). Writes go only through `submit_score` and `set_callsign`, with RLS on, bounds checks and rate limits. `deck_stats` is now a live view.

### Changed
- Docs now describe Supabase as the source of truth for accounts and boards (ADR 0004, superseding ADR 0001). The Fly Command Deck was never deployed; its docs are marked historical.
- Rewrote the repo copy in a plainer voice (#24).

### Removed
- The self-hosted command deck (ADR 0005): `server.js`, `fly.toml`, `Dockerfile`, `.dockerignore`, `deck.json`, `ops.html`, `smoke.sh`, the deck-only tools (`deck-deploy`, `db-backup`, the 15 `drill-*` scripts, `live-guard`, `parity-daily`, `audit-sql-bindings`, `feedback-report`, `monday-digest`, `profile-deck`, `testpilot-report`, `selftest-probe`), the deck specs, the Wardenfall deck runbook, and the deck boot, smoke, drill, TRUST_PROXY, port-drill and Docker image CI steps. The browser suite now runs on `tools/serve-static.mjs`; the game no longer fetches `deck.json` or probes `/api/health`.

### Fixed
- Upper-screen flash from film grain and chroma split (#21).
- Restored the deadscan CI gate (#23).

### Security
- Sanitized pilot deck links and locked down schema PII (#19); hardened mirror queries and the pilot page (#22).

### Housekeeping
- Repo hygiene: license section, PR template, security reporting link (#20).

### Removed
- `tools/db-sync.mjs`, `tools/mirror-schema.sql` and the hourly Mirror stats workflow (they targeted the retired mirror project `bhcczyyhadornihhzpsu`, which is no longer used).

### Coming soon
- Sign in with X (provider `x`), open as #26 and not merged yet.

## Earlier in October

- Boards, pilot profiles and the public mirror were changed to show the same best run (#14). That work targeted the Command Deck, which was never deployed.

## 2026-10-19

### Fixed
- Portal build fails loudly when `dist-portal.zip` is not created, with a python3 fallback when `zip` is missing (#13).

### Added
- Portal-mode build for web game portals: `npm run build:portal` writes `dist-portal.zip`. Enabled by `window.EMBERFALL_PORTAL` or `?portal=1` (#11).

### Security
- Pinned framed decks, closed the notes read, hardened the Vercel mirror (#10).

## Earlier releases

These notes used to live in the README. They're kept here as written at the time.

### v4.26.0 — "The Open Gate"

- Sign in with Google — the deck verifies the ID token itself and mints its own session, so a Gmail pilot is the same pilot on the same boards, with callsign linking for classic accounts.
### v4.25.0 — "The Listening Deck"

- one-line pilot notes on the game-over screen (anon-friendly, offline-queued, capped 5/h), PII-free funnel instrumentation (boot-armed-k1-w5, salted daily device hash), ops.html funnel+notes cards, feedback-report and monday-digest tools - and the probe() stale-false race fix the flush test flushed out
### v4.24.0 — "Signal"

- the fun curve renders on the recruiting page (marker-maintained, CI-checked); playtest feedback becomes a structured issue form asking the exact four questions; the deck gets ops.html - a noindex operator cockpit over health census, the live-ledger fence, limiter telemetry and the Wardenfall honor total
### v4.23.1 — "The Fence"

- live-ledger fence: EF_LIVE_LEDGER=1 decks report live:true in health and smoke, all 13 drills, and the browser suite REFUSE them - the battery never writes to production (born of the 2026-09-27 incident: a release battery seeded 5 machine pilots into the live Wardenfall deck; purged)
### v4.23.0 — "Glasscockpit"

- Ops gets a glasscockpit: /api/health now carries per-bucket 429 telemetry with no PII so limiter regressions show in ops instead of hiding in logs, the replay drill grew a ways-matrix proving the anti-cheat window honest across modes, perturbed telemetry shapes and per-hash windows, the game and the recruiting page preview properly wherever they are shared, and Fly.io deployment became a five-minute checklist with a committed fly.toml.
### v4.22.2 — "Open Surfaces"

- The surface audit closes the input-accessibility class everywhere: the playfield canvas now announces itself with the flight controls to assistive tech, the settings dialog traps Tab focus when opened from the title, and the action keys stay quiet behind modal screens — Enter on a settings switch no longer also launches a run.
### v4.22.1 — "The Recruiting Page"

- The playtest recruiting kit becomes a live, linkable page: an itch-style press one-pager with the hero shot, the wave-1 GIF, the CI-measured facts and the four playtest questions, deployed with the site and verified by the live-smoke job — send one link, recruit the first ten.
### v4.22.0 — "The World Stage"

- The global leaderboard actually works now: the deck learns a CORS allowlist and issues bearer sessions so the Pages game can sign up, sign in, climb the live boards and duel across origins, every pilot name links to a /pilot profile page, boards page past the top ten, and a deck-address field in settings aims any copy of the game at any deck.
### v4.21.2 — "Always Reachable"

- The DASH and PULSE buttons are now reachable on every device: hybrid pointer setups (touch second, mouse primary) get the touch controls via any-pointer detection with a first-touch upgrade as backstop, and the buttons answer Enter and Space for keyboard and screen-reader pilots with a guard so a real tap never double-spends a pulse; the roadmap also gains the container deployment path — the proven docker guarantees and the three gaps to a real rollout.
### v4.21.1 — "The Curve"

- **The touch controls are always reachable** — v4.21.1 removed the never-unhidden `hidden` attribute so DASH/PULSE could exist at all; v4.21.2 finishes the job: hybrid devices (touch as a *secondary* pointer — touch monitors, convertibles) now get the buttons via `any-pointer` detection, a first-touch upgrade catches whatever detection still misses, and the buttons answer Enter/Space so keyboard and screen-reader pilots can fire them, with a 700ms guard so a real tap never double-spends a pulse. Pinned by `tests/touch-buttons.spec.js`.
- **The fun curve ships** — every release now leaves one measured row (bot wave depth, kills, grazes, median fps) in a committed scoreboard, rendered as a README trend table, recorded by CI after the browser suite flies each new version, and gated so the table can never drift from the data.
### v4.21.0 — "Proof of Play"

- An autopilot bot now proves the core loop THROUGH PLAY (wave 3, 28 kills, grazes, combo x2 — pinned in CI), a fresh pilot is taught the striker at first sight, the press kit ships with a real wave-1 GIF, /api/health exposes a pilot census, and the battery refuses to touch a ledger that is not a scratch deck.
### v4.20.0 — "First Contact"

- Wave 1 fights back (first shooter at ~6s), the title shows your hull breathing on its pad, the blink-flanker Wisp joins wave 16+, a nine-lane tier-7 capstone weapon lands, and a new instrumented audit plays the game and pins the first-60-seconds contract.
### v4.19.1 — "The probe-able deck"

- Production mode keeps /api/health answerable over plain HTTP (it leaks nothing); every real endpoint still 426s without TLS, and the container deck proves it in CI — bare probe, prod 426, named-volume persistence, non-root.
### v4.19.0 — "Gates in the build"

- The replay window is drilled; the deck ships as a container whose build IS the battery; the world stats page is one click from the mirror.
### v4.18.0 — "The world, even offline"

- Deckless players now see the worldwide leaderboard — the Global tab falls back to the read-only public mirror with the world's publishable key, and the deck-linked boards render again after a shipped ReferenceError left them blank for anyone with ranked runs; account self-management is UI-proven end to end, /api/stats is rate-limited, and the deck database earns a daily verified backup.
### v4.17.1 — "The world page"

- stats.html puts the global leaderboard and gauntlet history on the open web — reading the locked public mirror with the world's key, styled to the game, failing gracefully when the mirror sleeps; the game's CSP now allows the mirror origin on that one page and nothing else.
### v4.17.0 — "The mirror"

- The deck's SQLite stays the only authoritative store, and a read-only Supabase mirror now publishes the public facts — callsigns, accepted scores, gauntlet days, lifetime totals — with row-level security letting the world read and no one write; tools/db-sync.mjs pumps it keylessly or by operator key, the deck answers /api/stats straight from the source, and no gameplay path ever touches the cloud.
### v4.16.0 — "Own your ledger"

- Accounts can now change their password, list their sessions, and delete themselves outright — one CASCADE transaction evicts every board entry and the callsign is retired forever — while the save vault actually holds six snapshots again (the old prune threw silently; rebuilt and drilled).
### v4.15.3 — "Pinned boots stay pinned"

- **Port resolution with intent** — an explicit `--port` flag now outranks an ambient `PORT` variable (previously `Number(env.PORT || flag) || 8123` let a stray shell export — this worktree's had `PORT=0` — silently hijack a pinned boot onto the default port). Values that don't parse to an integer 1–65535 exit with a loud error instead of silently falling back, and an occupied port fails with one honest line instead of a stack trace.
- **`tools/drill-port.mjs`** (CI step) — seven checks pin the whole contract: the flag beats a poisoned ambient `PORT`, `PORT` is honored without a flag, the 8123 default (proven two-world: on a free port it boots and answers, on a busy one the child must die on `EADDRINUSE` — never squat elsewhere), `PORT=0` without a flag exits loudly (the old chain silently defaulted), garbage flag/env values exit 1, and the boot log announces the port it actually took.

### v4.15.2 — "The deck remembers"

- **Sign-ins already survived restarts — now it's proven** — sessions are SQLite-backed (SHA-256 token hash, HttpOnly cookie), and `tools/drill-sessions.mjs` (CI step) proves the contract the hard way: SIGKILL the deck, reboot on the same ledger, and the same cookie still authenticates with the pilot's data intact. The actual gap was the opposite of lost logins: expired session rows were only removed lazily (when that exact dead token was presented again), so rows accumulated forever.
- **Session hygiene** — expired rows are now swept at boot and daily; live sessions are untouched (only `expires < now` is deleted), and explicit logout still ends the session immediately. All three behaviors pinned by the drill (13 checks).

### v4.15.1 — "Dead ghosts never pile up"

- **Duel ghost retention** — a duel is only flyable on its own day ("today's run only" is the create-time rule), so the deck now prunes challenges older than the retention window (7 days default, `EF_DUEL_RETENTION_DAYS`-tunable, floored at 1) at boot and every six hours — ghost payloads and their beats (by cascade) go with them. The cutoff derives from the same day-clock as the gauntlet, so a rehearsal deck prunes on its pinned day too.
- **One day-clock for duels** — the retention drill caught duels reading a third, private day derivation (`utcToday()` with `new Date()`) that ignored the rehearsal clock entirely; create, inbox and retention now read the same `deckDayOf` clock. On a pinned deck, a duel for the pinned day is accepted *and served* — proven in the drill, and the SQL-binding scanner still finds every day binding string-proven.
- **`tools/drill-retention.mjs`** (CI step) — four sequential deck boots on one data dir: the 10-day-old duel pruned at boot, the 2-day-old kept, the pinned cutoff followed (09-27 prunes 09-18), the strictly-`<` boundary honored (09-25 keeps 09-18), the env window honored (14d keeps both), and the pinned-day duel coherent end to end.

### v4.15 — "The rehearsal clock"

- **Rehearse the rare Sunday before it arrives** — `EF_DECK_DAY=YYYY-MM-DD` pins the deck's *day* (and nothing else) for live-fire drills: the daily gauntlet day, the medal window and the Wardenfall verdict become rehearsal-able on any calendar day. Deliberately narrow: sessions, rate limits, replay windows and board seasons stay on the honest wall clock, and the boot log announces a pinned deck loudly.
- **The honor loop, proven on the day itself** — `tools/drill-rare-sunday.mjs` (CI step) boots a pinned scratch deck on the deck's next real rare Sunday (2026-09-27) and flies the whole loop: an honest wave-16 run earns the Wardenfall medal with `wardenfall: 1` and the pinned day in the ledger, `/api/me` answers the lifetime count, a same-day repeat cannot inflate it, a wave-15 pilot on the same day is refused — and `/api/health`'s epoch proves the override never moved real time.

### v4.14 — "The day of the fall"

- **The rare day announces itself** — the countdown read the rare Sunday itself as "the next window is Nd away": on the one day the call-to-action matters most, the UI pointed *past* the live boss. The countdown now reads **0** on the rare day, the Daily tile says **WARDENFALL IS UP**, and the guide says "Wardenfall is up today" — pinned by a selftest that walks the seed to the next rare day and re-renders on it, and by a new parity-gate display contract checked across all 74 rare Sundays in the 2,922-day sweep.
- **The ledger travels, rehearsed end-to-end (v4.14.1)** — a two-device browser spec registers through the real account panel, seeds a felled fall into the deck ledger (day stamped from the deck's own clock), then signs in on a fresh profile: the plaque and the feat arrive with no run flown. The E2E caught the `/api/me` adoption path skipping the feat mint — fixed; the honor mints at every adoption point.
- **The deck's self-defense, executable** — `tools/drill-limiters.mjs` boots its own scratch deck and proves every rate-limit bucket honestly answers 429 at its budget (register 10, login 15, score 20, challenge 12, beat 12) with telemetry-backed probes so nothing 429s for the wrong reason. Until now the limiters were proven only by accident — a smoke burst and a drill stumbling into a 429. A CI step on every push.

### v4.13 — "The fall, felled"

- **The WARDENFALL plaque** — fell the rare Sunday boss and the honor becomes a possession: a deck-verified feat (`The fall, felled`), a lifetime `wardenfalls` count in the deck's ledger, and a gold sigil-crest plaque on the dock (one ✦ per fall, `×N` past five). No client claim can mint it — the deck derives the rare verdict itself and only an accepted daily run can carry it.
- **Monotonic adoption, cross-device** — the count rides the same contract as the alloy watermark: `/api/me` answers `wardenfalls` at sign-in (fresh devices learn their history), the daily submit response carries both the per-run flag and the deck's lifetime count (v4.13.1 — same-day reconciliation), and both adoption paths only ever rise.
- **Same-day reconciliation (v4.13.1)** — the daily submit response carries the deck's *lifetime* `wardenfalls` count beside the per-run flag, so two falls on two rare Sundays read honestly everywhere the same day — no `/api/me` pass needed.
- **Proven live on a scratch deck** — an honest wave-16 daily run on a plain Wednesday answered `wardenfall: 0`, a felled fall seeded into the ledger flipped `/api/me` to `wardenfalls: 1`, and 71 self-tests pin the feat's mode-gating, mint-once adoption and plaque contract.

### v4.12 — "The gates that watch the gates"

- **Executable SQL-binding audit** (`tools/audit-sql-bindings.js`, in CI) — the trap class behind the v4.11.1 week-window bug (epoch-ms bound against TEXT `created_day`) is now scanner-guarded across all 47 prepared statements. Mutation-verified: it fails on the pre-fix server.
- **Permanent parity gate** (`tools/parity-daily.js`, in CI) — the client's medal *display* and the deck's medal *authorization* are cross-extracted from source on every push: 2,922 days of rare-Sunday verdict agreement, a 900-check medal grid with cross-summed payouts, and the wave-2 anti-cheat pin (a score shortcut can never pay an un-felled Wardenfall). Mutation-verified with a drifted tier.
- **The guide renders itself** — the in-game Daily Gauntlet card is derived live from `DAILY_MEDALS`/`DAILY_TEMPO` (mutation-pinned: edit a table, the text follows), and the Daily tile walks the seed forward for a **Wardenfall horizon** — "in Nd" — with an honest 56-day cap where silence is the answer.
- **Live-fire drill #2: the duels week — now a CI step** — the full challenge loop flown against a running deck: create → inbox → ghost ownership → beat → idempotence → ownership refusals. Proven green on a scratch deck (24/24) and promoted to `tools/drill-duels.mjs`, replayed on every push by the smoke job (the drill's session budget stays inside the limiter window by construction; verified idempotent on rerun).

### v4.5 – v4.11 — "The pilot's ledger & the shared sky"

- **v4.11 — rare Sundays & the flawless week:** one Sunday in seven (drawn from the shared day key) wakes **Wardenfall**, the Gate Warden's corrupted sibling — four faster shield arcs, denser spikes, a twin-beam surge — worth its own wave-16 medal of 1,000 alloy, authorized by the deck's own derivation of the day. Fly a flawless Gauntlet week (accepted runs, seven UTC days) and the **FLAWLESS SEASON** feat lands with a dock plaque in Roman numerals. Rare-tier anti-cheat is structural: wave-gated only, so the kill is provable from the run itself — parity proven across 2,922 days of client/deck agreement.

- **v4.5 — the yard gives back:** irreversible alloy→honor donations at three tiers (Patron / Shipwright / Yardmaster) paying pure cosmetics — dock plate, gold ✦ board sigil, engraved title; the balance sim reaches 60 tests with golden parity for the boss statlines and the full Solar Tour registry; dock breathing and cloudbank drift honor reduced-motion; the paint wardrobe is pinned to measured CIE76 ΔE floors under protan/deutan/tritan (Machado 2009 matrices).
- **v4.6 — nothing earned is ever lost again:** the save vault (six rolling deck-side snapshots per account, inline restore), a build stub-guard that would have caught the placeholder-page incident in seconds, deterministic golden replays and type-specific foe AI in the mirror, and live SQLite backup tooling with verification.
- **v4.7 — the Daily goes worldwide:** one shared, day-scoped board for the seeded Daily Gauntlet (UTC days, server-windowed queries, today's fleet only) plus a once-a-day vault restore offer when the deck remembers a richer save than this device.
- **v4.8 — the week has a shape:** the Daily's tempo tightens Monday→Sunday with weekend score pay (Eclipse Sunday 1.40×), three once-per-tier-per-day medals from the deck's ledger (Crest / Crown / Eclipse), day streaks with the best kept forever, and the faucet audited in the economy model.
- **v4.9 — devotion, decorated:** streak feats at 7/14/30 days gifting two colorblind-verified laurel paints, Eclipse Sundays with an elite honor guard and the day-gated Solar Guard medal, a one-time in-game guide to the Gauntlet's contract, and a deck busy_timeout proven against foreign write locks.
- **v4.10 — the ledger on the board:** medal pips on the Daily day board read from the deck's ledger (two runs pool their honors), a weekly recap on the you-row (streak, flew days, the next laurel's horizon), and a reproducible deck query profiler — every board query measured sub-millisecond at 20× real scale.

### v4.0 – v4.4 — "Worlds that fight back & the pilot's hangar"

- **v4.0 — hazards & new hostiles:** six environmental systems (gravity wells, ion storms, cryofield, ring haze, flare tides, sulfur clouds) and six hostile classes with real verbs — pack telepathy, mortar arcs that burst into shrapnel, ally mending, rotating fire fans, honest rail telegraphs, and your own shadow mirrored back at you.
- **v4.1 — the dock:** your hull at 7× on a breathing pad, refit hot-spots pinned to the schematic, a paint shop, the tour wall, and a zero-stakes test range.
- **v4.2 – v4.3 — power priced in weakness:** the sigil bay (five sigils, each stating its price), hull mastery with tested awards, paints on local + worldwide boards and on rival ghosts, kill plaques earned per hull, duel entries in their challenger's colors.
- **v4.4 — the ledger closes:** eight new feats across tour, hazards, sigils, mastery, plaques and the wardrobe; economy audit updated with the extracted sink tables (`docs/economy-audit.md` §6); backdrop bakes are now keyed, so same-sky wave starts cost zero (measured 3.65 ms per avoided bake).

### v3.7 — hardening, honesty, fonts

- **Command Deck static allowlist:** the deck now serves exactly the game shell and nothing else — the database, source, git metadata and shell scripts all 404, enforced by a permanent smoke battery (T-LEAK) in CI
- **Honest boards:** unverified (review) runs no longer rank anywhere, including your own rank line; the smoke battery asserts an unaccepted run leaves the board empty
- **Security pass:** rate limits key on the real client IP behind proxies (`TRUST_PROXY`), password hashing moved off the event loop (async scrypt), logout cookie carries `Secure` on TLS
- **The 37-check self-test suite now gates CI headless**, with an exact-count + exact-name baseline so claims stay true
- **Brand fonts self-hosted** (Michroma + Chakra Petch, OFL) — the real identity renders on `file://` and offline
- **First-launch polish:** no changelog in front of a new player, no touch buttons over the title, dialogs that fit a phone screen
- **Economy correction:** the graze-heat multiplier now decays as documented (3s from the last graze) instead of freezing at its last value

### v3.5 – v3.6.1 — "The Living Sky & the Prism"

- **The living sky:** five rare events (comets, golden comets, graveyard fleets, relief convoys, pyres) on a shared scheduler with a tunable Sky traffic setting — alloy bonuses, career feats, a Sky log, and edge pointers so you never miss one
- **The deep sky breathes:** ring-band shear, storm swirl, creeping moon terminator, and three-plane nebula parallax — barely perceptible in the moment, unmistakable across a session; all palette-aware and frozen under reduced-motion
- **SERAPH, Prism-class:** the fifth hull and the second weapon class — a continuous cutting lance with a heat economy, piercing every hostile in its line; balance locked by suite tests
- **Cozy onboarding:** codex cards on first sight, flight school drills, dynamic difficulty easing, larger ships and touch controls, four accessibility palettes
- **Tooling era:** FPS profiler panel (Settings → Show FPS), economy simulator calibrated on real telemetry, dead-code/load-order gates, and CI that tests and publishes every release

### v3.3 — "Provenance"

- **Run provenance:** every run records checkpoint telemetry (one sample per wave/boss/heartbeat) and the server checks the aggregate for plausible progression
- **Anti-cheat engine:** rejects impossible depth, impossible score mass, impossible scoring velocity, non-monotonic tampering, malformed arcs, and 24h replays — 27/27 adversarial test battery
- **Score checks:** `accepted` runs pass aggregate plausibility checks and rank; `review` runs are stored but do not rank; rejected runs never touch the ladder. This is not an authoritative anti-cheat replay.
- **Weekly Gauntlet:** Monday-UTC seasons; your best five accepted runs of the week score the ladder, with live countdown and your rank
- **Friend duels:** send today's daily-run ghost to any pilot on the deck — a win is claimed only after the recipient finishes a higher-scoring, plausibility-checked run
- **Boards clean up:** global ladders show accepted plausibility-checked runs only

### v3.2 — "Command Deck"

- **Account system:** register/sign-in in Settings → Command deck; session persists across reloads; sign out keeps local progress
- **Worldwide boards:** new Global tab on the title screen — plausibility-checked top 10 per mode plus your own rank
- **Community runs:** every finished run posts to the deck (when signed in); accepted runs show their global rank on the game-over screen
- **Cloud saves:** alloy, hulls, refits, feats and settings follow the pilot between devices, with stale-copy protection in both directions
- **Update-proof shell:** service worker now ships updates immediately (network-first) and never caches the API

### v3.9 — "Solar Tour"

- **Solar Tour mode:** eight worlds, Mercury to the Kuiper Gate, in one hull — checkpoints bank alloy as you clear each world, death pays for ground held, sealing the Gate is the clear
- **A different sky every world:** endless and daily runs tour the solar system too — seeded world rotation every five waves, per-world tinted hostiles and rebuilt skies (storms, rings, craters, city lights); accessibility palettes keep their opposition, halving the tint
- **Selftest suite grows to 44**, including registry invariants, tint-vs-palette opposition checks and pure tour-settle math

### v3.1 — "Momentum"

- **Boss Rush mode:** all four capitals back-to-back, then an endless tail at wave-20 tempo — the showcase run
- **Replay ghosts:** your best daily run records itself and races you — draft, claim, and chase your own best line
- **High-vis bullets option:** dark rim on hostile fire for bright rooms / OLED
- **Performance gate:** the 20-test self-suite now includes a sustained-load benchmark — worst-case combat must hold the 120Hz sim budget on every commit
- **Economy audited:** hull-focused pilots reach their first hull around run 7; full collection completes around runs 31–35, after which a prestige sink is still recommended

### v3.0 — "Expanded Edition"

- **Post-processing stack:** two-stage bloom, chromatic aberration on impacts, per-palette final grade
- **Dynamic light layer:** engine glow, beam/explosion illumination, boss arrival wash
- **Backdrop life:** derelict capital silhouettes drifting past, and the Gate — a rift that widens as you descend the waves
- **Ship FX:** hostile warp-ins, dash afterimages, elite auras, boss phase shockwaves
- **Cinematics:** boss intro letterbox + nameplate, wave-clear micro slow-mo, game-over zoom
- **3 new hostiles:** Ram (telegraphed charge), Sniper (laser-sight lock-on), Shieldbreaker (EMP that disables your systems)
- **4th capital ship:** the Gate Warden, deep in the endless progression
- **Boons:** after each boss, draft 1 of 3 run-long upgrades and build a build
- **Daily mutators:** every daily run has a seeded twist — Glass Cannon, Swarm Protocol, and friends
- **Audio expansion:** per-boss scoring variants, title theme, low-hull sub-drone, game-over sting, combo stingers
- **Quality of life:** FPS cap for battery, save export/import, left-handed + large touch layouts, lifetime stats
