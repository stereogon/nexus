# Changelog

What changed in each release of Nexus, for the people using it. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). The reasoning behind each change is in
[`PROGRESS.md`](./PROGRESS.md).

To release: rename `[Unreleased]` to the version and today's date, for example
`## [0.1.0] - 2027-01-02`, set that version in `Cargo.toml`, `package.json` and
`crates/src-tauri/tauri.conf.json`, refresh `THIRD_PARTY_NOTICES.md` if a dependency
changed (`npm run build && npm run notices`), commit, then push a tag `v0.1.0`. The release workflow
refuses a tag that disagrees with any of them (`scripts/release-check.sh`).

## [Unreleased]

### Added

- `/template` puts a template into notes already written, beside a document or on their
  own, where templates had been offered only while notes were empty. Also **Template** in
  a line's `+` menu.

### Changed

- The template picker's preview is drawn as the note will look — headings, lists, callouts
  — rather than as Markdown.

## [0.1.0] - 2027-01-02

The first release.

### Notes
- Markdown notes with the formatting shown as you write and the marks hidden, as in Notion:
  headings, lists, to-dos, tables you type straight into, code, quotes and callouts.
- LaTeX formulas, Mermaid diagrams, and bar, line and pie charts made from a small form.
- Notion's handles and keys: `+` and `⋮⋮` beside each line, `/` for blocks, Tab to nest,
  ⌘D to duplicate, ⌘⇧↑ and ⌘⇧↓ to move.
- Paste from the web or Google Docs and the formatting comes as Markdown; paste or drop
  images; find and replace with ⌘F.
- **Templates**: twelve built in — lecture notes (Cornell), revision sheet, problem set,
  paper summary, literature matrix, reading log, book notes, document review, meeting
  notes, project plan, weekly review and daily journal — from the + menu or ⌥⌘N, and
  offered in empty notes. Save any item's notes as your own template, shared by every vault.

### Documents beside their notes
- Open a PDF on the left with its notes on the right. Highlight a sentence in one of four
  meanings — key concept, definition, exam, question — press **Link to notes**, and a
  citation lands in the notes that jumps back to that spot.
- Area highlights round diagrams and equations, sticky notes on a page, and undo for all of it.
- Slide decks and Word files (PPT, PPTX, DOC, DOCX) are converted to PDF once, when they are
  imported. If LibreOffice is not installed, Nexus offers to download it in one click,
  checked against its published checksum and installed only if it is LibreOffice's own
  signed, notarised copy. The original file is always kept.
- Page tones for reading at night — Printed, Sepia, Dusk and Night.

### Your vault
- Any folder is a vault of plain files: Markdown notes, the original documents, and small
  JSON files for highlights. Nothing is locked in a database, and nothing leaves your Mac.
- Folders nested up to five deep, shown one at a time in the sidebar; drag items between them.
- ⌘P searches names, notes and highlights across the vault; the highlights library gathers
  every highlight by meaning, folder and words.
- Each document and note reopens where you left it.

### The window
- Two layouts, Classic and Native, and twenty-five themes in light and dark, each checked for
  contrast.
