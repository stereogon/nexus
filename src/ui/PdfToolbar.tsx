/**
 * The document's header strip (redesign canvas, 2026-11-07): where it is and what it is
 * called, then how it is worked on — the tool, the view, find, the notes — and closing it.
 * Pages and zoom float at the foot of the document instead (`PageControls`).
 *
 * The Select | Box switch is the box tool from 2026-11-05 (asked for because Option-drag
 * is awkward on a touchpad), drawn as the canvas's tool control. The canvas also draws a
 * Sticky tool; sticky notes are made from the highlight menu, so there is no third tool
 * until there is something for it to do.
 *
 * The moon (2026-11-14) opens the page tones — Printed, Sepia, Dusk, Night — the same choice
 * as Settings has, a click from the page, for turning a tone off for a scan (`pageTones.css`).
 */
import { useState } from "react";

import { BoxSelectIcon, MoonIcon, ScrollPagesIcon, SinglePageIcon, TextCursorIcon } from "./icons";
import type { MenuAt } from "./menuPlacement";
import { choosePageTone, usePageTone } from "./pageTone";
import { TONES } from "./pageTones";
import { PopMenu, under } from "./PopMenu";
import type { ViewMode } from "./viewMode";

export function PdfToolbar({
  title,
  place,
  mode,
  onClose,
  onMode,
  boxing,
  onBoxing,
  onFind,
  notesOpen,
  onNotes,
}: {
  readonly title: string;
  /** The folders the document is in, as `CS454 / Week 3`; empty at the top of the vault. */
  readonly place: string;
  readonly mode: ViewMode;
  readonly onClose: () => void;
  readonly onMode: (mode: ViewMode) => void;
  /** Whether a plain drag draws a box rather than selecting text. */
  readonly boxing: boolean;
  readonly onBoxing: (on: boolean) => void;
  readonly onFind: () => void;
  /** Whether the notes are showing beside the document. */
  readonly notesOpen: boolean;
  readonly onNotes: () => void;
}) {
  const tone = usePageTone();
  const [tones, setTones] = useState<MenuAt | null>(null);

  return (
    <div className="viewer-bar pane-head" data-tauri-drag-region="">
      <span className="viewer-title" data-tauri-drag-region="">
        {place !== "" && (
          <span className="viewer-place">
            {place}
            <span className="viewer-place-slash"> /</span>
          </span>
        )}
        <span className="viewer-name">{title}</span>
      </span>

      <div aria-label="Tool" className="segmented" role="group">
        <button
          aria-pressed={!boxing}
          onClick={() => {
            onBoxing(false);
          }}
          aria-label="Select"
          title="Select text to highlight it"
          type="button"
        >
          <span className="seg-icon">
            <TextCursorIcon />
          </span>
          <span className="seg-label">Select</span>
        </button>
        <button
          aria-pressed={boxing}
          onClick={() => {
            onBoxing(true);
          }}
          aria-label="Box"
          title="Draw a box around a diagram or scan (or hold Option and drag)"
          type="button"
        >
          <span className="seg-icon">
            <BoxSelectIcon />
          </span>
          <span className="seg-label">Box</span>
        </button>
      </div>

      <div aria-label="View mode" className="segmented" role="group">
        <button
          aria-pressed={mode === "scroll"}
          onClick={() => {
            onMode("scroll");
          }}
          aria-label="Scroll"
          title="Scroll through the pages"
          type="button"
        >
          <span className="seg-icon">
            <ScrollPagesIcon />
          </span>
          <span className="seg-label">Scroll</span>
        </button>
        <button
          aria-pressed={mode === "page"}
          onClick={() => {
            onMode("page");
          }}
          aria-label="Page"
          title="One page at a time"
          type="button"
        >
          <span className="seg-icon">
            <SinglePageIcon />
          </span>
          <span className="seg-label">Page</span>
        </button>
      </div>

      {/* The view's own controls, one glass capsule in the Native layout; `display:
          contents` elsewhere, so Classic and Islands lay them out as before. */}
      <div className="bar-cluster">
        <button
          aria-expanded={tones !== null}
          aria-haspopup="menu"
          aria-label="Page tone"
          aria-pressed={tone !== "printed"}
          className="chrome-icon"
          data-opens="page-tone"
          onClick={(event) => {
            const control = event.currentTarget;

            setTones((open) => (open === null ? under(control, "right", 220) : null));
          }}
          title="Page tone"
          type="button"
        >
          <MoonIcon />
        </button>
        {tones !== null && (
          <PopMenu
            at={tones}
            items={TONES.map(({ name, label }) => ({
              label,
              checked: name === tone,
              icon: (
                <span aria-hidden="true" className="page-tone-chip" data-tone={name}>
                  A
                </span>
              ),
              onSelect: () => {
                choosePageTone(name);
              },
            }))}
            label="Page tone"
            note="Photos and scans change with the page."
            onDismiss={() => {
              setTones(null);
            }}
            opener="page-tone"
          />
        )}
        <button aria-label="Find in document" className="chrome-icon" onClick={onFind} title="Find (⌘F)" type="button">
          <svg aria-hidden="true" fill="none" height="16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.4" viewBox="0 0 16 16" width="16">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.4 10.4l3.2 3.2" />
          </svg>
        </button>
        <button
          aria-label="Notes"
          aria-pressed={notesOpen}
          className="chrome-icon"
          onClick={onNotes}
          title={"Show or hide the notes (⌘\\)"}
          type="button"
        >
          <svg aria-hidden="true" fill="none" height="16" stroke="currentColor" strokeWidth="1.4" viewBox="0 0 16 16" width="16">
            <rect height="10" rx="2" width="12" x="2" y="3" />
            <path d="M10 3v10" />
          </svg>
        </button>
      </div>
      <button aria-label="Close document" className="chrome-icon" onClick={onClose} title="Close" type="button">
        <svg aria-hidden="true" fill="none" height="14" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" viewBox="0 0 14 14" width="14">
          <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" />
        </svg>
      </button>
    </div>
  );
}
