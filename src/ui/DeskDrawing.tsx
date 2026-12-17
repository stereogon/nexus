/**
 * What Nexus is, drawn: a page, a note beside it, and a citation joining them.
 *
 * The Native layout's empty pane, from the canvas's NativeEmpty artboard (2026-12-17). The
 * other layouts keep the ghost (`PixelGhost`); both are mounted and the layout's
 * stylesheet shows one, so choosing a layout needs no component to know which is chosen.
 *
 * Decoration only, hidden from assistive technology: the sentence under it says what to
 * do. Drawn in markup rather than shipped as an image for the reason the ghost is — its
 * colours are the theme's tokens, so it cannot drift from the palette.
 */
export function DeskDrawing() {
  return (
    <div aria-hidden="true" className="desk-drawing">
      <span className="desk-shadow" />

      <span className="desk-page">
        <span className="desk-line desk-heading" />
        <span className="desk-line" />
        <span className="desk-marked">
          <span className="desk-line desk-highlight" />
          <span className="desk-key">K</span>
        </span>
        <span className="desk-line desk-short" />
        <span className="desk-boxes">
          <span />
          <span />
          <span />
        </span>
      </span>

      <svg className="desk-thread" fill="none" height="260" viewBox="0 0 440 260" width="440">
        <path d="M206 74 C 262 82, 206 150, 232 162" strokeDasharray="3 5" strokeLinecap="round" strokeWidth="1.8" />
        <circle cx="206" cy="74" r="3.5" />
      </svg>

      <span className="desk-note">
        <span className="desk-note-title">Your notes</span>
        <span className="desk-line" />
        <span className="desk-line desk-short" />
        <span className="desk-cite">Page 4</span>
        <span className="desk-line" />
      </span>
    </div>
  );
}
