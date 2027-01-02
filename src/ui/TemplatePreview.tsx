/**
 * A template drawn as its note will look (2027-01-02): headings, lists, tasks, tables,
 * callouts, formulas and diagrams rendered, where the picker showed the Markdown itself.
 *
 * The notes editor's own rendering in a read-only view, rather than a second renderer to
 * keep in step with it: the same language, appearance and live preview the notes use, so
 * what the preview shows is what "Use template" gives. Nothing in it can change the text —
 * a change filter refuses every edit, including the ones a widget makes itself (ticking a
 * task, choosing a code block's language) — and a new template replaces the whole state.
 */
import { EditorState, Prec } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useEffect, useRef } from "react";

import { notesMarkdown } from "../notes/language";
import { livePreview } from "../notes/preview/field";
import { notesAppearance } from "../notes/theme";

const ignore = () => undefined;

/**
 * Over the notes' look, so ahead of it: as tall as the template, without the notes' room to
 * scroll past the end or their margin for block handles, which a preview has neither of.
 */
const onCard = Prec.highest(EditorView.theme({
  "&": { height: "auto" },
  ".cm-content": { padding: "20px 28px" },
}));

const readOnly = [
  notesMarkdown,
  EditorView.lineWrapping,
  notesAppearance,
  onCard,
  // A template holds no citations, page links or images of an item; were one hand-written
  // into a template file, it is drawn and does nothing when pressed.
  livePreview({ onCite: ignore, onPage: ignore, imageUrl: () => null }),
  EditorView.editable.of(false),
  EditorState.readOnly.of(true),
  EditorState.changeFilter.of(() => false),
];

export function TemplatePreview({ text }: { readonly text: string }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);

  useEffect(() => {
    const parent = host.current;
    if (parent === null) {
      return undefined;
    }
    const made = new EditorView({ parent });
    view.current = made;

    return () => {
      made.destroy();
      view.current = null;
    };
  }, []);

  useEffect(() => {
    view.current?.setState(EditorState.create({ doc: text, extensions: readOnly }));
  }, [text]);

  return <div className="template-page" ref={host} />;
}
