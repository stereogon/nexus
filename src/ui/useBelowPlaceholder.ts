/**
 * Where the templates offered in empty notes go (2026-12-29): just under the editor's
 * placeholder, at its left edge.
 *
 * The notes' heading is drawn inside CodeMirror and the editor scrolls inside its own
 * scroller, so nothing outside the editor can simply follow it in the page's flow, and the
 * placeholder cannot hold the offer itself: CodeMirror draws it `aria-hidden` and ignoring
 * the pointer, so buttons inside it could be neither reached nor pressed. So the offer is
 * laid over the pane and placed from the placeholder's box, measured again whenever the
 * editor's content changes size (a title wrapping onto a second line, a narrower pane) or
 * scrolls. A fixed offset was the first version and sat on top of the placeholder's text.
 */
import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";

/** The space left under the placeholder's last line before the offer starts. */
const GAP_PX = 14;

export function useBelowPlaceholder(offer: RefObject<HTMLElement | null>, shown: boolean): CSSProperties | undefined {
  const [place, setPlace] = useState<CSSProperties | undefined>(undefined);

  useLayoutEffect(() => {
    const pane = offer.current?.offsetParent;
    if (!shown || !(pane instanceof HTMLElement)) {
      return undefined;
    }

    const content = pane.querySelector(".cm-content");
    const scroller = pane.querySelector(".cm-scroller");
    const measure = () => {
      const placeholder = pane.querySelector(".cm-placeholder");
      if (placeholder === null) {
        return;
      }
      const from = pane.getBoundingClientRect();
      const box = placeholder.getBoundingClientRect();

      setPlace({ top: box.bottom - from.top + GAP_PX, left: box.left - from.left });
    };

    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(pane);
    if (content !== null) {
      resized.observe(content);
    }
    scroller?.addEventListener("scroll", measure, { passive: true });

    return () => {
      resized.disconnect();
      scroller?.removeEventListener("scroll", measure);
    };
  }, [offer, shown]);

  return place;
}
