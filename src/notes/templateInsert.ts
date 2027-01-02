/**
 * Inserting a template into notes already written (2027-01-02), from `/template` or `+`'s
 * menu. The user: "i was actually initially searching for template option using
 * /template" — templates had been offered only while notes were empty.
 *
 * As the table picker is opened (`tableInsert.ts`): the menu asks the editor, through a
 * facet it is built with, to open the picker for the line, and the chosen template is
 * written here. It goes in as one edit, so ⌘Z takes it out, and never over anything
 * written: only over the empty line the menu was opened from.
 */
import { Facet } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

import type { Filled } from "../templates/templateFill";

/** The line a template goes on, as it read when the picker opened. */
export interface TemplateLine {
  readonly from: number;
  readonly to: number;
  readonly original: string;
}

/** How the editor opens the template picker; none in an editor without one. */
export const templatePicker = Facet.define<(line: TemplateLine) => void, ((line: TemplateLine) => void) | null>({
  combine: (openers) => openers[0] ?? null,
});

/**
 * The text to write between `before` and `after`, the lines either side, so the template
 * stands apart: a blank line from any written line next to it, as a heading or a list needs.
 */
export function spaced(filled: Filled, before: string | null, after: string | null): Filled {
  const prefix = before === null || before.trim() === "" ? "" : "\n";
  const body = filled.text.replace(/\n+$/u, "");
  const suffix = after === null || after.trim() === "" ? "" : "\n";

  return { text: prefix + body + suffix, cursor: prefix.length + Math.min(filled.cursor, body.length) };
}

/**
 * Writes `filled` over `line` and puts the cursor where the template says. If the line has
 * changed since the picker opened, writing over it would replace the wrong text, so the
 * template goes on a new line after the cursor's instead.
 */
export function insertTemplate(view: EditorView, line: TemplateLine, filled: Filled): void {
  const doc = view.state.doc;
  const unchanged = line.to <= doc.length && view.state.sliceDoc(line.from, line.to) === line.original;
  const cursorLine = doc.lineAt(view.state.selection.main.head);
  const from = unchanged ? line.from : cursorLine.to;
  const to = unchanged ? line.to : cursorLine.to;
  const at = doc.lineAt(from);
  const before = unchanged ? (at.number > 1 ? doc.line(at.number - 1).text : null) : cursorLine.text;
  const end = doc.lineAt(to);
  const after = end.number < doc.lines ? doc.line(end.number + 1).text : null;
  const placed = spaced(filled, before, after);
  const text = (unchanged ? "" : "\n") + placed.text;
  const cursor = (unchanged ? 0 : 1) + placed.cursor;

  view.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: from + cursor },
    scrollIntoView: true,
    userEvent: "input.template",
  });
  view.focus();
}
