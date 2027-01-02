<p align="center">
  <img src="crates/src-tauri/icons/128x128@2x.png" width="128" height="128" alt="The Nexus icon: a hand-drawn paper creature with a folded corner and a smile, in white on near-black">
</p>

# Nexus

<p>
  <a href="https://github.com/stereogon/nexus/actions/workflows/ci.yml"><img src="https://github.com/stereogon/nexus/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <img src="https://img.shields.io/badge/platform-macOS-lightgrey?logo=apple" alt="Platform: macOS">
  <img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&amp;logoColor=white" alt="Tauri 2">
  <img src="https://img.shields.io/badge/Rust-1.97-B7410E?logo=rust" alt="Rust 1.97">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript, strict">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/licence-source--available-lightgrey" alt="Licence: source-available"></a>
</p>

**A local-first macOS app for Markdown notes — on their own, or beside the documents they are about.**

**[Website](https://stereogon.github.io/nexus/)** · **[Download](https://github.com/stereogon/nexus/releases/latest)** · [What's new](./CHANGELOG.md) · [Privacy](./PRIVACY.md)

Keep plain notes in folders, or open a PDF, slide deck or handout on the left with its notes
on the right, tied together: highlight a sentence on a page, press **Link to notes**, and a
citation lands in your notes that jumps back to that exact spot. Everything is plain files
in a folder you choose. Nothing leaves your Mac.

> **Status:** in active development (version 0.1.0). What is new in each release is in
> [`CHANGELOG.md`](./CHANGELOG.md); [What works today](#what-works-today) and
> [Not built yet](#not-built-yet) give an honest picture of the rest.

## Download

Get the disk image from **[Releases](https://github.com/stereogon/nexus/releases/latest)**:

| Mac | Download | Install |
|---|---|---|
| Apple silicon (M1 and later) | `Nexus_*_aarch64.dmg` | Open it and drag **Nexus** to **Applications**. |

**The first time you open it,** macOS says it cannot check Nexus for malicious software,
because Nexus is not yet signed by Apple. Open **System Settings → Privacy & Security**,
scroll down and choose **Open Anyway**; macOS remembers the choice. [Why it
asks](#why-macos-warns-about-it). Each release has a `.sha256` file beside the disk image,
so `shasum -a 256 -c Nexus_*_aarch64.dmg.sha256` checks the download.

On an Intel Mac, [build it from source](#set-up-locally-from-source).

![Nexus, "Read on the left. Write on the right.": a distributed systems lecture deck with highlights on the left, and its notes on the right with a citation, a diagram and a formula, in the Lagoon theme](docs/screenshots/workspace.jpg)

<table>
  <tr>
    <td><img src="docs/screenshots/paper.jpg" alt="Nexus, &quot;Papers, taken apart properly.&quot;: a two-column research paper with its claim, a definition and a doubt highlighted, beside notes with a citation and a chart"></td>
    <td><img src="docs/screenshots/highlights.jpg" alt="Nexus, &quot;Every highlight, in one place.&quot;: the highlights page gathering a lecture's and a paper's highlights by kind"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/search.jpg" alt="Nexus, &quot;⌘P finds anything.&quot;: the search window finding a paper, a line of notes and a highlight"></td>
    <td><img src="docs/screenshots/notes.jpg" alt="Nexus, &quot;Notes that look the part.&quot;: lecture notes on their own, with a citation, a diagram, a formula and a callout"></td>
  </tr>
</table>

![Nexus, "Twenty-five themes. Make it yours.": Settings open over the workspace, showing every theme, the fonts and the page tones](docs/screenshots/themes.jpg)

![Nexus, "Start from a template.": the template picker open on its Study shelf, previewing Cornell lecture notes](docs/screenshots/templates.jpg)

The pictures show a made-up term of study (the course, lecturer, paper and its authors are
all invented), drawn through the test suite's harness, never anyone's real notes, in the
Native layout and the Lagoon theme. They are retaken, posters and all, with
`npx playwright test -c scripts/screenshots/screenshots.config.ts`.

---

## Principles

- **Offline, always.** No accounts, no telemetry, no network requests. Fonts, the PDF
  engine, KaTeX, Mermaid and Chart.js are all bundled. The Content Security Policy blocks
  outside connections.
- **Your files, readable without Nexus.** A vault is an ordinary folder. Notes are Markdown,
  highlights are JSON, and every document is kept as a PDF next to its original.
- **Never lose work.** Every write is atomic (temp file → `fsync` → rename). A file that
  fails to parse is backed up, not discarded. Notes edited elsewhere while open are flagged
  as a conflict, not overwritten.
- **Private by construction.** Logs hold error codes and timings only. Nothing you typed or
  named, not even a file path, is ever written to them.

## What works today

**Vault**
- Open any folder as a vault. Its folders nest up to five levels deep.
- The sidebar shows **one folder at a time**: step into a folder, back out with the arrow or
  the breadcrumb. Whatever you add goes into the folder showing, so nothing needs filing.
- **Plain notes**: `+ Note` makes a note with no document beside it, written full width.
- `+ Folder` makes a folder; the edit panel moves an item to another one, taking its notes,
  highlights and remembered place with it.
- Search everything with `⌘P`: a window listing names, lines of notes and highlights from
  every folder, each saying where it is. `↑`/`↓` to choose, `↵` to open at that place.
- A **Highlights library** of every highlight in the vault, filterable by meaning, folder
  and words — "every exam point in Week 3".
- Import with `Import…`, the file picker (`⌘O`) or by dropping files on the window. PDFs are
  used as they are; PPT, PPTX, DOC and DOCX are converted to PDF once, at import, by
  LibreOffice. If you do not have it, Nexus offers to download it for you in one click
  (302 MB, once, and installed only if it is LibreOffice's own signed, notarised copy) and then converts what was waiting.
  The original is always kept.
- Each item can have a **number**, taken from a document's file name at import
  (`2. Process.pdf` is number 2, "Process") and editable; numbers order a folder's items.
- Edit an item's title, number, tags and folder in a side panel.
- Delete an item from the same panel. It moves, whole, to the vault's hidden `.trash`
  folder; drag it back out in Finder to restore it.

**Reading**
- PDF rendering with pdf.js, in continuous-scroll or one-page mode. Pages and zoom float at
  the foot of the document: arrows, a page field, zoom and fit-width.
- Zoom with a trackpad pinch, Ctrl and the scroll wheel, or ⌘+ / ⌘−.
- Each document and note reopens where you left it, and Nexus reopens the last one on launch.
- Find in the open document (`⌘F`): every match marked, Enter for the next.
- Text highlights in four meanings: **K**ey concept (amber), **D**efinition (green),
  **E**xam (red), **Q**uestion (blue). Each carries its letter as well as its colour.
- Area highlights around diagrams and equations: hold **Option** and drag, or use the box tool.
- Sticky notes on a slide, which can be dragged, resized, reworded and cited.
- Undo and redo for all of the above (`⌘Z` / `⌘⇧Z`).

**Templates**
- Twelve built in, on six shelves: **Study** (lecture notes in the Cornell layout, revision
  sheet, problem set), **Research** (paper summary, literature matrix), **Reading** (reading
  log, book notes), **Work** (document review, meeting notes), **Planning** (project plan,
  weekly review) and **Everyday** (daily journal).
- `⌥⌘N` or **Note from template…** in the `+` menu opens the picker: find, a preview drawn
  as the note will look, and a name, which for a journal is the day. **Make note** puts the
  note in the folder showing.
- Empty notes offer the three that suit what is open — a slide deck offers lecture notes, a
  PDF a paper summary — and **All templates…**. They go the moment you type; `⌘Z` takes a
  template out again.
- In notes already written, beside a document or not, `/template` (or **Template** in a
  line's `+` menu) opens the picker and puts the template on that line.
- A template fills in `{{title}}`, `{{date}}`, `{{document}}` and `{{folder}}`, and puts the
  cursor at `{{cursor}}`.
- **Save notes as a template** in an item's edit panel keeps your own, shared by every vault,
  in `~/Library/Application Support/Nexus/Templates/` as Markdown files. Citations, page links
  and pictures that belong to that one note are left out, and today's date becomes
  `{{date}}` again.

**Notes**
- A Markdown editor (CodeMirror 6) with live preview in the same view: headings, lists,
  tables, task lists, quotes, and code blocks with syntax colouring for JavaScript,
  TypeScript, CSS, HTML and JSON.
- LaTeX through KaTeX, diagrams and charts. A broken block shows a hint inline and never
  takes the editor down.
- **Table** in the `+` menu: pick the size from a grid, then type straight into the cells
  (Tab and Enter move between them; Tab in the last cell adds a row). A toolbar above the
  table adds, moves and deletes rows and columns, aligns a column and turns the header
  row off or on. Drag the edge between two columns to resize one; double-click it to fit
  the words again. Rows grow with their words. It stays an ordinary Markdown table in the
  file, with any widths on a hidden comment line above it.
- **Diagram** in the `+` menu opens a block to paste [Mermaid](https://mermaid.js.org) code
  into; the diagram is drawn below it as you type.
- **Chart** in the `+` menu opens a small form: bar, line or pie, a title, axis names, and a
  grid of labels and values (paste cells straight from a spreadsheet). A drawn chart has
  an **Edit chart** button that reopens it. Underneath it is a ```` ```chart ```` block of
  JSON, which can also be written by hand.
- **Find and replace** in the notes with `⌘F` while writing: Enter and Shift-Enter step
  through the matches, Replace changes the one shown, Replace all changes every one.
- Paste or drop images. They are saved into the item's `assets/` folder.
- Paste from the web or Google Docs and the formatting comes as Markdown: headings, lists,
  bold, links, code, tables. Paste a link over selected words to make them a link. ⌘⇧V
  pastes plain text instead.
- A Notion-style format bar over a selection, or docked open from the notes' **Aa** button
  to choose a format before writing; shortcuts too, plus highlighting in the notes in the
  same four meanings, each with its letter.
- Coloured words, as in Notion: the **A** in the format bar colours the text or the
  background behind it, in Notion's nine colours. Saved as Notion writes it,
  `<span color="red">…</span>`, so Notion and Nexus read each other's colours.
- Markdown underneath, never on screen: `# ` makes a heading and disappears, as in Notion.
  Copying gives the Markdown.
- Notion-style handles: hover a line for `+` (add a line below) and `⋮⋮` (drag to move it,
  or click for Delete, Duplicate and Turn into); headings appear as dashes down the right
  edge, to jump between.
- Citations and images are elements: kept or removed whole. Typing ``` opens a code block
  to write in.
- To-dos are drawn as boxes; a done one is struck through.
- Type `/` for the same blocks as `+`, narrowed as you type; ↑ ↓ and Enter to choose.
- Callouts (Note, Tip, Important, Warning, Caution), stored as GitHub's `> [!NOTE]` alerts;
  an image's words are shown as its caption.
- Notion's keys: Tab and Shift-Tab nest list items, ⌘D duplicates a block, ⌘⇧↑ and ⌘⇧↓ move
  it, ⌘⌥0 turns it back into text. Select several lines and ⋮⋮ acts on all of them.
- Drag an item or a folder in the sidebar onto another folder, or up the folder path above
  the list, to move it there.
- A document that asks for things Nexus does not do (running a program, opening the web)
  says so above its pages; ✕ puts that away, or **Don't show again** silences it for that
  document on this Mac.
- **Notes only** hides the document to work in its notes as a page; **Show document** (or ⌘\)
  brings it back. Side by side is the default.
- Saves as you type. The divider between document and notes can be dragged, and so can the
  sidebar's edge; both widths are remembered on this Mac.
- A bar across the top holds the sidebar's toggle and Search everything. With the sidebar
  hidden, a slim rail keeps its N, the highlights library and Settings.

**Linking**
- **Link to notes** saves the highlight and inserts a citation at your cursor:
  `> 📌 **[Page 4](cite://<id>)**: *"…the sentence you highlighted…"*`
- Clicking a citation scrolls the document to the highlight and pulses it.
- A highlight that is cited shows a ¶ marker; clicking it scrolls the notes to the citation.

**Pages**
- A **page** is a note inside a note: type `/page` in the notes, name it, and its link goes
  where the cursor was. It opens beside the same document, with the way back up above its
  title; pages can hold pages. Pages never appear in the sidebar, which keeps the item marked
  open, but ⌘P finds them.
- The **Pages** button in the notes header lists the pages in the note on screen, puts back
  the link of one whose link was taken out, and deletes one after asking (it moves to the
  vault's `.trash`).

**Look**
- Twenty-five themes in every colour — Paper, Ink, Plain, Graphite, Contrast, Contrast
  Dark, Funky, Solar, Sakura, Sepia, Sky, Meadow, Citrus, Lagoon, Indigo, Neon, Fjord,
  Forest, Ocean, Terminal, Midnight, Emerald, Ember, Aurora and Cyberpunk 2077 — or follow
  macOS between Paper and Ink, chosen in Settings (the gear at the foot of the sidebar). Every one is
  contrast-tested.
- A **page tone** for documents, as readers have: Printed, Sepia, Dusk or Night, from the
  moon in a document's bar or in Settings, in any theme. Photos and scans change with the
  page, so it stays Printed until you choose. Where a theme's accent would
  clash with a highlight colour, that highlight takes another colour in that theme; its
  letter (K/D/E/Q) stays.
- A font, in Settings: the theme's own, **Mono** (IBM Plex Mono) or **System** (the Mac's
  own, San Francisco). Funky comes in its own face, Recursive Casual.
- Two layouts, in Settings: **Classic**, panes edge to edge, or **Islands**, each pane a
  rounded island on one base, in every theme.

**Diagnostics**
- An error panel (`⌘0`, or Settings → Errors since launch) lists every error shown since
  launch, each with a code and a plain sentence saying what to do. The Settings gear
  shows a dot when there have been any.

## Install the app

Nexus comes as a standard macOS disk image (`.dmg`), from
[Releases](https://github.com/stereogon/nexus/releases/latest) or built yourself with
`npm run app:build` (see below).

1. Open `Nexus_0.1.0_aarch64.dmg` and drag **Nexus** into **Applications**.
2. Open Nexus from Applications. The first time, macOS will refuse, saying it cannot check
   the app for malicious software. Go to **System Settings → Privacy & Security**, scroll to
   the message about Nexus, and choose **Open Anyway**. macOS remembers the choice.
3. Choose **Open a vault** and pick a folder for your notes. An empty folder is fine.

The disk image is built for **Apple silicon** (M1 and later). On an Intel Mac, build from
source instead.

### Why macOS warns about it

Apple trusts an app without asking when it is signed with a **Developer ID certificate** (part
of the paid Apple Developer Program) and **notarized**, meaning Apple has scanned it. Nexus is
built with a free *ad-hoc* signature instead. That keeps the app intact and identifiable, but
does not tell Gatekeeper who made it, so macOS asks you to confirm once. Removing the
prompt for everyone would need a Developer ID and notarization added to the build. See
[Releasing](#releasing).

## Not built yet

Recorded in [`PROGRESS.md`](./PROGRESS.md) with the reasoning for each:

- Remembering zoom per document (the page and position are remembered; zoom is not yet).
- Page thumbnails, the document outline, Fit page.
- `⌘L`, `⌘B`, and `⌘\` split presets (today `⌘\` shows or hides the notes).
- Renaming or deleting a folder (Finder does these meanwhile; Nexus picks the change up
  when the vault is next read).
- The "Reorganize vault" screen (the engine exists; it files by course and week, which the
  window no longer asks for).
- The rest of the diagnostics drawer: past logs, converter output, timings.
- Restyling parts of the UI from the approved design canvas.
- From the comparison with Notion (2026-11-09), not yet built: toggle lists, links between
  items with backlinks (pages link within an item), colouring for more code languages
  (Python and others each need a package), and the format bar offering Diagram, Chart,
  Table and Callout. Underline and columns have no Markdown form, so they are left out.
- An MCP server, so AI agents (Claude and others) can search, read and add to a vault
  directly. Planned; see `PROGRESS.md` for the questions it raises first.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `⌘O` | Import a document |
| `⌘P` | Search window: names, notes and highlights in every folder |
| `⌘F` | Find in the open document (in the notes: find and replace) |
| `⌘\` | Show or hide the notes |
| `⌘Z` / `⌘⇧Z` | Undo / redo highlights and sticky notes (in the notes: your typing) |
| `⌘0` | Error panel |
| **Option**-drag | Area highlight |
| `⌘B` `⌘I` `⌘⇧S` `⌘E` `⌘K` | Bold, italic, strikethrough, code, link (in the notes) |
| `⌘⌥1`–`3` / `⌘⌥4`–`6` | Headings / bulleted, numbered, to-do list (in the notes) |
| `⌘⇧H` | Highlight in the notes |

## How a vault is stored

```text
StudyVault/
├── .nexus/                    # Derived cache only — safe to delete, rebuilt by a scan
├── Journal/                   # An ordinary folder
│   └── monday-plans/          # A plain note: no document beside it
│       ├── manifest.json
│       ├── notes.md
│       └── assets/
└── CS454/
    └── 02-raft-consensus/     # A document with its notes
        ├── manifest.json      # Title, number, tags, order, where the document came from
        ├── source/
        │   ├── original.pptx  # The file you imported, kept for reconversion
        │   └── document.pdf   # What the viewer renders
        ├── notes.md           # Markdown with cite://<id> links
        ├── annotations.json   # Highlights and sticky notes, in page-relative coordinates
        ├── pages/             # Pages inside the notes: <id>.md, front matter then Markdown
        └── assets/            # Images pasted or dropped into the notes
```

- **An item is any folder holding a `manifest.json`**; every other folder is just a folder.

- **Highlight positions are fractions of the page** (`0.0`–`1.0` of the unscaled page), so
  they land in the same place at any zoom, on any screen, and on a future iPad app.
- **Everything inside a bundle is relative**, so an item's folder can be moved or synced
  without rewriting anything.
- **Per-device state stays off the vault.** Theme and notes width live in
  `~/Library/Application Support/Nexus/`. A sync client therefore never sees them.

## Architecture

```text
crates/
├── lecture-core     Pure Rust domain logic: no Tauri, no UI, no platform code.
│                    Compiles for aarch64-apple-ios, checked on every gate run.
├── lecture-fs       Filesystem adapters: atomic storage, stores, vault scan, logging.
├── lecture-convert  Optional LibreOffice converter behind DocumentConverterPort.
└── src-tauri        Thin IPC adapter (the `nexus-app` crate). No business logic.
src/
├── ipc/             Typed wrappers for every command; every payload validated with Zod.
├── pdf/             Page geometry, selection and coordinate maths.
├── notes/           Markdown rules: citations, formatting, live-preview widgets.
└── ui/              React components and hooks; stylesheets in ui/styles/.
e2e/                 Playwright journeys in WebKit, against a mocked backend.
fixtures/            Contract fixtures written by Rust, read by TypeScript tests.
```

The stack is Tauri 2, Rust 1.97, React 19, TypeScript 6 (strict), Vite, CodeMirror 6 and
pdf.js. Desktop-only capabilities are ports (traits) in `lecture-core` with adapters
elsewhere. That keeps the domain portable to the planned iPadOS companion app.

## Set up locally (from source)

You need a Mac. These steps take a fresh machine to a running development build.

1. **Xcode Command Line Tools** (the compiler and macOS SDK):
   ```sh
   xcode-select --install
   ```
2. **Rust**, through rustup (<https://rustup.rs>):
   ```sh
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```
   You do not choose a version. `rust-toolchain.toml` pins Rust 1.97.0 with the iOS target,
   and rustup installs exactly that the first time you build.
3. **Node.js 22**, from <https://nodejs.org> or with Homebrew (`brew install node@22`).
4. **The code and its packages:**
   ```sh
   git clone https://github.com/stereogon/nexus.git
   cd nexus
   npm ci
   ```
5. **Run it:**
   ```sh
   npm run app
   ```
   The first build compiles the Rust side and takes a few minutes; later starts are quick.
   A window opens. Choose **Open a vault** and pick a folder.

**Use a throwaway vault while developing:** a new folder with a PDF or two in it. A
development build writes real files.

Optional extras:

| For | Install |
|---|---|
| Importing PPT, PPTX, DOC and DOCX | Nothing: the app offers to download LibreOffice the first time. An installed `brew install --cask libreoffice` is used instead, and the converter's tests need it |
| Running the end-to-end tests | `npx playwright install webkit` |

### Build the app and disk image

```sh
npm run app:build
```

When it finishes:
- `target/release/bundle/macos/Nexus.app` is the app
- `target/release/bundle/dmg/Nexus_0.1.0_aarch64.dmg` is the disk image to share

The build is for the Mac it runs on (`aarch64` on Apple silicon).

### Check it

```sh
./scripts/gate.sh
```

The gate is the project's definition of done, and CI runs the same script. It runs:
- `cargo fmt --check`, `cargo test`, `cargo clippy -D warnings`
- the iOS compile check of `lecture-core`
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`
- the LibreOffice end-to-end tests (when LibreOffice is installed)
- the Playwright suite (when WebKit is installed)
- the 300-line file limit

Every step runs even if one fails, so you see everything that is broken at once.

## Releasing

1. In [`CHANGELOG.md`](./CHANGELOG.md), rename `## [Unreleased]` to the version and today's
   date, `## [0.1.0] - 2027-01-02`, and set that version in `Cargo.toml`, `package.json` and
   `crates/src-tauri/tauri.conf.json`.
   If any dependency changed since the last release, refresh the licence notices with
   `npm run build && npm run notices` (it needs
   `cargo install cargo-about --locked --features cli --version 0.9.3`) and commit
   `THIRD_PARTY_NOTICES.md`; the release refuses notices that do not match what it ships.
2. Commit on `main`, then tag and push: `git tag -a v0.1.0 -m "Nexus 0.1.0" && git push origin main v0.1.0`.
3. [The release workflow](.github/workflows/release.yml) checks the tag against the
   manifests and the changelog (`scripts/release-check.sh`, which can be run first
   locally), runs the full gate, checks the notices, builds the disk image and its `.sha256`, and drafts a
   release with the changelog entry as its notes.
4. Read the draft on GitHub and press **Publish**. Only then does the Download link above
   point to it.

Releases are unsigned for now: people approve Nexus once under Privacy & Security.
Signing with a Developer ID and notarising would remove that, and needs the Apple Developer
Program (US$99 a year). The Mac App Store is not planned: it requires sandboxing, and
Nexus needs to read the vault folder you choose and to run LibreOffice.

## Documentation

| File | What it holds |
|---|---|
| [`CHANGELOG.md`](./CHANGELOG.md) | What changed in each release |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | How to work on Nexus: setup, standards, the definition of done |
| [`claude-spec.md`](./claude-spec.md) | The product specification, with dated amendments where it changed |
| [`PROGRESS.md`](./PROGRESS.md) | Milestones, the decision log, known gaps, and every dependency's licence |
| [`CLAUDE.md`](./CLAUDE.md) | The binding rules for AI assistants working in this repository |
| [`PRIVACY.md`](./PRIVACY.md) | What Nexus connects to (one download, only when asked), and what it keeps where |
| [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) | The licence of every font, crate and package inside the app, generated from what ships |
| [`LICENSE`](./LICENSE) | The terms: source-available, use it freely, only the author distributes it |

## Licence

Nexus is **source-available, not open source.** The code is public so anyone can read it and
see exactly what the app does with their files. You may download Nexus from
[Releases](https://github.com/stereogon/nexus/releases/latest) and use it on your own Macs,
build it from source for yourself, and send changes as pull requests; only its author may
distribute it. The full terms are in [`LICENSE`](./LICENSE).

Every bundled font, crate and package keeps its own licence. Their texts are in
[`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md), which also ships inside the app, and
the reasoning for each in [`PROGRESS.md`](./PROGRESS.md#5-licences). All fonts are under the
SIL Open Font License.
