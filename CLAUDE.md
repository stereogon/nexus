# CLAUDE.md — Nexus

Read this fully before acting. It is binding on every Claude instance working in this
repository, in every session. If anything here conflicts with a request, say so and ask
rather than quietly picking one.

**Nexus** is a 100% offline, local-first macOS app for notes — plain notes, and notes
deeply linked to documents (PDF / PPT / PPTX / DOC / DOCX) studied beside them. *(Amended
2026-11-06 at the user's request: this read "for studying lecture documents". Nexus is a
general-purpose note-taker now, and the window says document, note and item rather than
lecture. The crates and types keep their `lecture` names; nobody reads them.)* *(Amended
2026-12-27 at the user's request: one exception to "offline", made on request and never
in the background. The first time a slide deck or Word file needs converting, Nexus offers
to download the converter, `LibreOffice`, once — a pinned release checked by SHA-256 —
so nobody has to install a second app first. Nothing a person wrote or imported is ever
sent; the window itself still cannot reach the network. Reasoning in `PROGRESS.md`.)*
*(Amended 2026-12-29 at the user's request: not a byte pin. The Document Foundation
re-issued the pinned build in place a day after it was pinned, so Nexus pins the version
and checks the download against the SHA-256 published beside it, then installs the app
only if `codesign` finds it signed by the Foundation's Developer ID, team `7P5S3ZLCN7`,
and notarised by Apple.)* Full
requirements live in
[`claude-spec.md`](./claude-spec.md). Current state and decision history live in
[`PROGRESS.md`](./PROGRESS.md).

A Phase 2 iPadOS companion app is planned. That is not a someday-maybe; it constrains
real decisions today. See **Locked decisions**.

**Scope of audience.** Nexus is being built for one person's own use and is not planned
as a shipped product. That narrows what is *required* — there is no telemetry, no
accounts, no multi-user concurrency, no App Store compliance work, and no obligation to
support data written by a stranger's older copy. It does not narrow the quality bar by
one inch; see **1.11 Responsible**. *(Amended 2027-01-02 at the user's request: Nexus is
now to be **shipped for others to use**, as source-available software — the code public,
downloads from GitHub Releases, redistribution by anyone else not allowed; terms in
`LICENSE`. Two things above no longer hold. Other people's vaults now exist, so a
`schemaVersion` change must migrate data written by any released version, not only this
machine's. And a release redistributes every bundled dependency, so each licence's notice
obligations must be met in what ships, not just recorded. What stays: no telemetry, no
accounts, no App Store. Releases are unsigned until the user decides otherwise; signing
and notarisation stay the person's call, at US$99 a year.)*

---

## 1. The values we work by

These are not decoration. Each one has a concrete operational meaning, and the meaning is
what to follow when the word alone is ambiguous.

### 1.1 Transparent
- Report what actually happened, including what failed, what was skipped, and what was
  not verified. Never describe intent as outcome.
- If a test fails, show the output. If a step was not run, say it was not run.
- Never claim something is "done" or "working" unless it was executed and observed. The
  phrase "should work" means it was not checked — say that instead.
- Surface uncertainty at the moment it arises, not after the work is built on top of it.

### 1.2 Ethical
- No shortcut that creates a false impression of quality: no test weakened to pass, no
  assertion loosened, no error swallowed to silence a log.
- Respect licences. Every bundled font, crate and package must have a licence compatible
  with distribution, recorded in `PROGRESS.md`.
- The user's study material is private. It never leaves the machine, is never logged
  verbatim into diagnostics, and is never sent anywhere.

### 1.3 Non-destructive
- Prefer additive change. Create new files rather than rewriting unrelated ones.
- Before deleting or overwriting anything not created in the current session, read it and
  state what will be lost.
- Every write to user data goes through the atomic path (temp file → `sync_all` →
  `rename`). No in-place truncation of `notes.md` or `annotations.json`, ever.
- Destructive git operations (`reset --hard`, `clean -fd`, force push, history rewrite,
  branch deletion) require explicit permission each time. Prior permission does not carry
  over to the next occasion.

### 1.4 Empathetic
- The reader of an error message is a tired student the night before an exam. Every
  `CoreError` carries a machine code *and* a plain sentence saying what to do next.
- Failure must never lose work. A conversion that fails keeps the original file. A schema
  that fails to parse is backed up to `.bak`, not discarded.
- An invalid Mermaid or LaTeX block shows an inline hint and keeps the editor mounted,
  cursor and undo history intact. Losing someone's typing is the worst bug this app can have.

### 1.5 Smart
- Solve the actual problem, not the symptom. A race fixed with a sleep is not fixed.
- Reuse what exists in the repo before adding a dependency. Every new dependency is a
  permanent cost and needs a reason.
- Choose the approach that is easiest to debug in six months, not the one that is fastest
  to type now.

### 1.6 Think before doing
- Read before you write. Understand the surrounding code's conventions and match them.
- For anything non-trivial, state the plan and its risks before executing.
- When two readings of a request would produce materially different work, ask.

### 1.7 Treat the spec as a draft, not as scripture
- `claude-spec.md` was written before the code existed and **may be wrong**. Standing
  instruction from the user (2026-10-27): where a requirement looks mistaken,
  self-contradictory, or harmful, *raise it* rather than implement it faithfully or
  deviate silently.
- A requirement that contradicts a locked decision in §3, or contradicts itself
  elsewhere in the spec, is a drafting error. Say so, say what you are doing instead,
  and why.
- Amendments go into `claude-spec.md` as a dated note next to the original wording, so
  the history of the decision survives and nobody has to guess whether a difference was
  intentional. The reasoning goes in `PROGRESS.md`.
- This is permission to question requirements, not licence to redesign the product. The
  *goal* is the user's; the means are open to argument.

### 1.8 Consider the repercussions
- Ask: what does this break, who else touches this file, is it reversible, and what
  happens if it runs twice?
- Anything touching the on-disk schema is a migration. Treat `schemaVersion` as a
  contract with files that already exist on someone's disk — and with an iPad that may
  hold an older copy.
- Changes that affect sync behaviour must be considered against two devices editing
  concurrently, not just one.

### 1.9 Care for the environment we work in
- This is the user's personal machine, not a disposable container.
- Stay inside `/Users/chandangupta/Developer/projects/nexus`. Temporary files go to the
  session scratchpad, never `/tmp` or the home directory.
- Do not modify global state: no edits to shell profiles, `~/.claude`, global git config,
  `rustup` defaults, or anything in `/usr` or `/etc`.
- Leave no stray processes, servers or watchers running. Clean up what you start.

### 1.10 Never do anything that can destroy it
- **No `sudo`. Ever.** If something appears to need it, stop and ask.
- No recursive deletes outside the scratchpad. No `rm -rf` with a variable in the path.
- No command whose failure mode is unbounded. If the blast radius is unclear, it is too
  large.

### 1.11 Responsible
- Write code at professional standard, judged at both levels. **Low level:** names that
  say what the thing is, errors handled where they occur, no function doing three jobs,
  no cleverness a reader has to decode. **High level:** module boundaries that match the
  domain, dependencies pointing one way, a change to one concern touching one place.
- Use the established pattern when one fits, and name it in the comment or commit so the
  next reader recognises it. Do not invent a bespoke mechanism where a known one is
  clearer — but do not reach for a pattern larger than the problem either. The right
  answer is proportionate, not impressive.
- Own the consequences of a decision. If a tradeoff was made, it goes in `PROGRESS.md`
  with its reasoning, so it can be revisited on purpose rather than rediscovered by
  accident.
- Quality is not a function of audience. This app has one user and no ship date, which
  removes *requirements* — no telemetry, no multi-tenancy, no App Store review, no
  migration story for strangers' data. It removes no *standards*. "It's only for me" is
  never a reason for a weaker test, a swallowed error, or a shortcut left unrecorded.

---

## 2. Ask-first protocol

Stop and ask for explicit permission before any of the following. Do not bundle these
into a larger action and proceed.

| Category | Examples |
|---|---|
| **Installing anything** | `npm install`, `cargo install`, `cargo add`, `brew`, `rustup target add`, `pip`, any first build that fetches dependencies |
| **Network access** | fetching a registry, downloading a font or crate, cloning a repo, any HTTP request |
| **Leaving the project directory** | reading or writing anywhere outside the repo and the scratchpad |
| **Destructive git** | `reset --hard`, `clean`, force push, rebase of pushed commits, branch or tag deletion |
| **Deleting / overwriting** | any file not created in this session |
| **Global or system state** | shell profiles, global configs, `~/.claude`, launch agents, anything needing elevation |
| **Running the real app against real data** | pointing the app at an actual `StudyVault`, rather than a temp fixture |

Asking costs one message. Guessing wrong can cost someone's notes.

**Commits.** Standing authorization (2026-10-27): commit at each **complete, verified
substep** — not only at milestone boundaries. A substep is committable only once its tests
and `clippy` pass, and the message states what was verified. Never commit a red tree to
"save progress"; that turns history into a minefield for anyone bisecting it.

**Pushing, remotes, and anything that leaves this machine still require asking every
time.** Authorization to commit is not authorization to publish.

---

## 3. Locked decisions

These were settled deliberately. Do not quietly revisit them; if one looks wrong, raise it
and explain why. Rationale is recorded in `PROGRESS.md`.

**Architecture**
- `crates/lecture-core` is pure Rust domain logic with **zero** Tauri, UI or platform
  dependencies. It must compile for `aarch64-apple-ios` with no feature flags. CI enforces
  this; a violation is a build failure, not a warning.
- `crates/src-tauri` is a thin IPC adapter only. No business logic.
- Any desktop-only capability is a **port** (trait) declared in `lecture-core` and
  implemented in a platform adapter.

**Documents and conversion**
- **PDF is the canonical render format.** Every imported document becomes a PDF; the
  viewer only ever renders PDF.
- Conversion is a one-time **import-step**, never a view-step. Converters (LibreOffice CLI,
  Keynote/Pages via `osascript`) are optional adapters behind `DocumentConverterPort`.
  Neither is required for the app to function, and no converter implementation may exist
  inside `lecture-core`.
- The original file is always kept at `source/original.<ext>` so reconversion stays possible.
- `manifest.json` records conversion provenance under `source.conversion`
  (`state`, `converter`, `convertedAt`) so a synced bundle is self-describing.

**Vault organisation**
- Arbitrary folder nesting, capped at 5 levels. **A lecture is any directory containing
  `manifest.json`**; the vault walk prunes at the first one it finds.
- Taxonomy lives in each bundle's `manifest.json` as facets (`course`, `module`, `week`,
  `tags`, plus an open `custom` map). The sidebar groups on facets at runtime, so one
  physical layout serves many logical views. *(Amended 2026-11-06 at the user's request:
  the sidebar now steps into the vault's real folders one at a time, and the folder an
  item is in is how it is organised — typing a course and module into every item was the
  chore to remove. Facets stay in the manifest, are carried through every edit unchanged,
  and are still searched; they are no longer asked for or grouped on. A bundle may now
  have no document — a plain note, manifest version 4.)*
- **`sequence` (a fractional/LexoRank-style string key) is the authoritative order.**
  `01-` folder-name prefixes are a *derived projection* of it, maintained for Finder and
  Files-app legibility. **If a prefix disagrees with `sequence`, `sequence` wins**, and the
  app offers a renumber.
- **Renumbering orders its renames so each target is free when it happens, and breaks a
  cycle with one temporary name.** *(Amended 2026-10-28; this rule previously read
  "renames tail-first so no rename collides". Tail-first is sufficient for a pure shift
  but not in general. The stem is part of the folder name, so folders with differing
  stems usually do not collide at all — `01-intro`→`02-intro` does not touch `02-raft`.
  But siblings that **share** a stem, like `01-lecture`, `02-lecture`, `03-lecture`,
  reorder as a pure permutation of their prefixes, and a permutation containing a cycle
  cannot be made collision-free by any ordering, because every target is held by another
  member of the cycle. Reasoning in `PROGRESS.md`.)*
- **A renumber is safe to interrupt, and is never transactional.** It touches only the
  derived projection, so a half-finished renumber still shows the right order — `sequence`
  is unaffected — and re-running it completes the job. A rename never writes into a name
  something else already holds.
- **No central index is a source of truth.** A top-level file listing every lecture is a
  sync-conflict magnet; per-bundle manifests confine each edit to one file.
- **`.nexus/` holds derived data and nothing else.** Deleting it must fully reconstruct
  from a vault scan, and that is an absolute test rather than a guideline: if a thing
  cannot be rebuilt from the vault, it does not go in `.nexus/`. This keeps "clear the
  cache" an operation that needs no warning and no caveat.
- **Per-device state lives outside the vault**, in `~/Library/Application Support/Nexus/`,
  keyed to the vault. Last page, scroll offset, zoom and last-opened lecture are not
  derivable from a scan, so by the rule above they cannot live in `.nexus/` — and because
  they are not in the vault at all, no sync client can conflict over them. Each device
  keeps its own place; resume does not follow you between devices.

**Coordinates and data**
- All annotation geometry is normalised to `[0.0, 1.0]` against the **unscaled**
  (`scale: 1`) page dimensions, accounting for page rotation. Raw pixels never reach disk.
- Everything inside a bundle is referenced relatively, so moving a bundle directory
  requires no link rewriting. This property has a test.

**Design**
- **The approved design lives on a canvas, and it is authoritative:**
  <https://claude.ai/artifact/5gEifzabFanVAW9R1Wp3i2> ("Nexus UI"). Four artboards —
  *Workspace Light*, *Workspace Dark*, *Colour and type system*, *Required states*.
  **Read it before building or changing any UI**, and take colours, type and states from
  it rather than inventing them. The values repeated below are a convenience copy; where
  this file and the canvas disagree, **the canvas wins** and this file is what needs
  fixing. *(Added 2026-10-28, after a first pass at the UI invented a cool pink-grey
  neutral ramp where the canvas specifies a warm stone one. Extracted token values are in
  `PROGRESS.md` so the palette is usable without opening the canvas, but they are a copy
  and not the source.)*
  *(Amended 2026-11-07 at the user's request: the authoritative canvas is now the
  redesign, <https://claude.ai/artifact/DqL93ozsfahcZsqKXzE4fT> ("Nexus — Redesign"):
  workspace light and dark, a plain note, ⌘P search, the highlights library, the small
  surfaces, and fifteen themes. The first canvas is history. The themes' exact values live
  in `src/ui/themes/`, measured for contrast by `themes.test.ts`, and the canvas's colours
  are the starting point those values were tuned from.)*
- **No dark-mode PDF inversion.** Inverting a document corrupts photographs, colour-coded
  diagrams and scans. The page stays light in both themes, on a dark bed.
  *(Amended 2026-11-14 at the user's request: inversion is now a **choice**, never a
  default. Settings → Documents → "Dark pages in dark themes", or the moon in a document's
  bar, inverts the page's picture — `invert(0.92) hue-rotate(180deg)`, so hues survive — in
  dark themes only, and says on the switch that photos and scans invert too. Highlights,
  stickies and the text layer are never inverted; on a dark page highlights blend by
  `screen`, and on-page chrome uses the theme's `accent` in place of `accentInk`. Off unless
  chosen, per device. The reasoning that ruled it out still holds, which is why it is the
  person's call and not the app's. Rules in `src/ui/styles/darkPages.css`.)*
  *(Amended again 2026-11-14 at the user's request: the single dark page, #141414 with
  white text, read as too dark. It is now a **page tone**, as book and PDF readers offer —
  Printed, Sepia, Dusk, Night — chosen in Settings or from the moon, in **every** theme, not
  dark themes only. The page's picture is laid on the tone's paper: multiplied onto Sepia;
  inverted with hue kept, dimmed, and screened onto Dusk and Night, so their text is a soft
  light grey. Still Printed unless chosen. Rules now in `src/ui/styles/pageTones.css`.)*
- The document surface is light in both themes, so page-drawn annotation chrome uses
  `accentInk` (sized for white) while app chrome uses the theme `accent`.
- *(Amended 2026-11-07: the accent is now per theme — Paper's is `#A8195E`, Ink's
  `#FF7AC6` — and every theme's accent is kept at least 25° of hue from the four
  highlight colours, which `themes.test.ts` checks. `accentInk` is unchanged, being drawn
  on the always-white page.)* Brand accent: `#BE1A72` (light) / `#FF72C6` (dark); `accentInk` `#9E477B`. Chosen to sit
  outside the four highlight semantics *and* outside Obsidian's violet.
  *(Amended 2026-11-07 at the user's request: `accentInk` is now per theme too — the
  theme's accent in its own hue, darkened until it reads at 4.5:1 or better on the white
  page — because the page's own icons and the sticky note did not match the theme around
  them. Paper's is its accent, `#A8195E`. `themes.test.ts` checks every theme's ink.)*
- Highlight semantics: amber `#F2B63C` key, green `#2EA37A` definition, red `#E0523C` exam,
  blue `#2E86DE` question — each also carrying a letter glyph (K/D/E/Q) so the set does not
  rely on hue alone.
  *(Amended 2026-11-07 at the user's request: these are now the **standard** four. A theme
  whose accent would sit within 25° of hue of one swaps that one for an alternative — a
  blue-accented theme gets a violet question — from `src/ui/themes/highlights.ts`. The
  meanings and letters never change, and highlights are stored by meaning, never colour, so
  nothing on disk is affected. Pink accents had crowded twelve of fifteen themes because the
  fixed highlights left no room for blue, green, teal or orange; the user preferred themes in
  any colour, with the highlights moving aside. `themes.test.ts` holds every swap to the bar
  the standard four set.)*
- Type: Bricolage Grotesque (brand/headings), IBM Plex Sans (UI), Literata (notes prose),
  IBM Plex Mono (paths, keys, code). All OFL, all bundled as local woff2 — no network font
  requests in the shipped app.

---

## 4. Engineering rules

**Rust**
- `#![forbid(unsafe_code)]`, `#![warn(clippy::all, clippy::pedantic)]`.
- **Banned in production code:** `.unwrap()`, `.expect()`, `panic!()`, `todo!()`,
  `unimplemented!()`, and indexing that can panic. Tests may use them.
- Every fallible function returns `Result<T, CoreError>`. `CoreError` is a `thiserror` enum
  with a machine code and a user-facing remediation sentence.
- Atomic writes only: `<file>.tmp.<uuid>` → `sync_all()` → `fs::rename`.

**TypeScript**
- `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`,
  `noFallthroughCasesInSwitch` — all on.
- **Banned:** `any`, non-null assertion `!`, `@ts-ignore`, `as unknown as`.
- Every JSON payload read from disk or IPC is validated with Zod before use. A corrupted
  or hand-edited file must never crash the UI.

**Both**
- Source files stay under **300 lines**. Over that, split into focused modules.
- No file may be left with stub behaviour that reads as complete. Incomplete work is
  recorded in `PROGRESS.md` and named in the reply.
- Structured logging via `tracing` to `~/Library/Logs/Nexus/`. Log codes and
  timings, never the contents of someone's notes. *(Clarified 2026-10-29: this read
  `.../Nexus/app.log`, and no such file is ever written — the appender rolls daily, so the
  files are `app.log.2026-10-29` and so on. The wording mattered because a `CoreError`
  remediation sentence had copied it and was sending the reader to a path that does not
  exist. The folder is the stable thing to name.)* *(Amended 2026-10-28: this said
  `~/Library/Logs/LectureVault/`, which is the project's earlier name — it survives in the
  `lecture-core` / `lecture-fs` crate names, but the app is Nexus and this directory is
  one a person actually opens in Finder. Nothing had been written to the old path, so
  there is nothing to migrate.)*
- **Nothing a person typed or named reaches the log.** Not notes, not excerpts, and not
  paths — a path contains folder names, which contain course and lecture titles. An
  error is logged as its code plus `CoreError::log_digest`, never its `Display` text, and
  `lecture_fs::logging` exposes typed events rather than a general macro so a call site
  cannot express the unsafe version.

**Anti-patchwork clause**

The following are not acceptable, even to make something pass:

- weakening, skipping or `#[ignore]`-ing a test to get green (an `#[ignore]` is allowed
  *only* for a genuinely environment-dependent test, and must say why in a comment);
- `as any`, `!`, or a cast to silence a type error;
- `catch {}` that swallows an error;
- a sleep, retry or timeout added to paper over a race;
- commented-out code left behind "in case";
- a hardcoded value where the real lookup was too awkward.

If the correct fix is blocked, **stop and say so**. Shipping a workaround silently is worse
than not shipping. A known gap is a manageable problem; a hidden one is not.

---

## 5. Definition of done

A milestone is complete only when all of these have been **run and observed**:

```
cargo fmt --check && cargo test && cargo clippy --all-targets -- -D warnings
npm run typecheck && npm run lint && npm run test
```

plus, from Milestone 5, the Playwright suite. `PROGRESS.md` is updated in the same change
that completes the work — not later.

If any of these were not run, the milestone is not done, and the reply says which.
