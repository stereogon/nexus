# Privacy

Nexus has no account, no telemetry, no analytics and no crash reporting. What you write and
what you import stays on your Mac. Nothing you have written, imported or named is ever sent
anywhere, by Nexus or on its behalf.

## What Nexus connects to

**Nothing, unless you ask it to convert a slide deck or Word file.** The window Nexus draws
is not allowed to reach the network at all: its content security policy
(`crates/src-tauri/tauri.conf.json`) permits only the app's own files.

The one exception is the converter. The first time a PPT, PPTX, DOC or DOCX file needs
turning into a PDF and LibreOffice is not installed, Nexus offers to download it, and does
so only if you press the button. It then fetches, from The Document Foundation's own
servers (`download.documentfoundation.org`, or their archive if that copy has moved):

- the LibreOffice disk image for one pinned version, and
- the SHA-256 checksum published beside it, which the download must match.

Those requests carry nothing about you or your files; The Document Foundation sees what any
web server sees, your IP address and that the file was requested. The download is installed
only if macOS confirms it is signed by The Document Foundation and notarised by Apple.
Converting happens on your Mac, with that copy of LibreOffice, and nothing is uploaded.

Nexus does not check for updates. New versions are on
[GitHub Releases](https://github.com/stereogon/nexus/releases).

macOS itself may contact Apple when you first open Nexus, as it does for any downloaded app;
that is the operating system, not Nexus.

## What Nexus keeps, and where

| What | Where |
|---|---|
| Your notes, documents, highlights and pictures | The vault folder you chose, as plain files you can read, move, back up or delete |
| A listing of the vault, rebuilt from it if deleted | `.nexus/` inside the vault |
| Your place in each document, the last vault and item open, and the window's choices: theme, layout, font, page tone and pane widths | `~/Library/Application Support/Nexus/` |
| Your own templates | `~/Library/Application Support/Nexus/Templates/` |
| LibreOffice, if Nexus downloaded it | `~/Library/Application Support/Nexus/LibreOffice/` |
| Logs, for diagnosing a fault | `~/Library/Logs/Nexus/` |

The logs hold error codes, timings and events. They never hold the text of your notes,
quotes from your documents, or file and folder names, because names say what your work
is about. Nothing reads them but you.

Deleting `~/Library/Application Support/Nexus/` and `~/Library/Logs/Nexus/` removes
everything Nexus keeps outside your vault. Your vault is yours to keep or delete.

## The website

[The Nexus website](https://stereogon.github.io/nexus/) is hosted by GitHub Pages. It has no
scripts, cookies or analytics, and loads nothing from anywhere else. GitHub, as the host,
sees what any web host sees; its own terms and privacy statement cover that.

## Questions

Open an issue on [GitHub](https://github.com/stereogon/nexus/issues).
