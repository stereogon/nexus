/**
 * The Markdown editor, built on CodeMirror 6.
 *
 * CodeMirror edits the text itself, so `notes.md` on disk is exactly what was typed: no
 * document model to translate through, nothing reformatted on the way back. Undo history,
 * line wrapping and Markdown highlighting are its own; `cite://` badges are `citeLinks`.
 *
 * The view is built once per `generation` and owns its text from then on. React does not
 * push the text back in on every keystroke — that is the classic way to lose a cursor and
 * an undo stack, and §1.4 calls losing someone's typing the worst bug this app can have.
 * The text is only replaced wholesale when the parent says the notes changed underneath:
 * a different lecture, or "use theirs" after a conflict.
 */
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useEffect, useRef, useState, type Ref } from "react";

import { formatStateOf, pickedByHandle } from "../notes/markSelection";
import { notesFind, type NotesFind } from "../notes/findInNotes";
import { layoutFor, notesExtensions, pageLayout } from "./notesExtensions";
import type { FormatState } from "./NotesFormatBar";
import { NotesFindBar } from "./NotesFindBar";
import { BlockHandles } from "./BlockHandles";
import { HeadingRail } from "./HeadingRail";
import { EditorDialogs, type ChartOpen } from "./EditorDialogs";
import { SlashMenu } from "./SlashMenu";
import { turnInto } from "./blockMenus";
import { formatOf, NotesFormatting } from "./NotesFormatting";
import { useNotesHandle, type NotesHandle } from "./useNotesHandle";
import type { MenuAt } from "./menuPlacement";

import { citationOffsets, nextOccurrence } from "../notes/citeLinks";
import { flashLine } from "../notes/flash";

import { slashSession, type SlashSession } from "../notes/slash";
import type { PageLine } from "../notes/pageLinks";
import type { TableLine } from "../notes/tableInsert";
import type { TemplateLine } from "../notes/templateInsert";
import { cellFormatting } from "../notes/preview/tableCellFormat";
import { setHeading, type PageHeading } from "../notes/pageHeading";

export type { NotesHandle };

export function NotesEditor({
  text,
  generation,
  onChange,
  onCite,
  handle,
  onReady,
  imageUrl,
  onPasteImage,
  reveal,
  formatting,
  page,
  heading,
  onPage,
  onUp,
  onNewPage,
  onTemplate,
}: {
  /** The text to start from, taken afresh only when `generation` changes. */
  readonly text: string;
  readonly generation: number;
  readonly onChange: (text: string) => void;
  readonly onCite: (id: string) => void;
  readonly handle: Ref<NotesHandle>;
  /** Called once the view exists, so citations made before it loaded can go in. */
  readonly onReady: () => void;
  /** Where an image path in the notes loads from, or `null` if it is not one to load. */
  readonly imageUrl: (src: string) => string | null;
  /** Keeps a pasted image; resolves to the path to insert, or `null` if it was not kept. */
  readonly onPasteImage: (file: File) => Promise<string | null>;
  /**
   * A highlight to show the citation of, from its indicator in the document. A new object
   * each time, so pressing the indicator again moves on to the next citation.
   */
  readonly reveal: { readonly id: string; readonly nonce: number } | null;
  /** The format controls are docked open, so they are there before anything is written. */
  readonly formatting: boolean;
  /** The notes as a whole page — a plain note, or a document's notes shown alone. */
  readonly page: boolean;
  /** The title and the line under it, drawn above the first line (`pageHeading`). */
  readonly heading: PageHeading;
  /** A page link was pressed. */
  readonly onPage: (id: string) => void;
  /** A page's way up was pressed. */
  readonly onUp: () => void;
  /** Makes a page named `title` inside these notes, resolving to the line that links it. */
  readonly onNewPage: (title: string) => Promise<string>;
  /** `/template` was chosen on `line`: the pane opens the picker, which needs its context. */
  readonly onTemplate: (line: TemplateLine) => void;
}) {
  const host = useRef<HTMLDivElement | null>(null);
  const body = useRef<HTMLDivElement | null>(null);
  // The text as it now is, for the heading rail, and whether the view exists yet: the
  // overlays' effects run before this component's, so they wait on this rather than
  // finding no editor once and never looking again.
  const [current, setCurrent] = useState(text);
  const [viewReady, setViewReady] = useState(false);
  const view = useRef<EditorView | null>(null);
  // Whether the format controls last showed a table cell's selection.
  const inCell = useRef(false);
  // What the selection or cursor has, and where a floating bar goes for a selection; `null`
  // until the editor has reported once.
  const [format, setFormat] = useState<{
    readonly at: MenuAt | null;
    readonly state: FormatState;
    readonly selected: boolean;
    readonly inCell: boolean;
  } | null>(null);

  // The latest callbacks, read by the view's listeners. Rebuilding the view to pick up a
  // new callback would throw away the cursor and the undo history.
  // The chart form, open on a block or a new chart's line, and why its last save failed.
  const [chart, setChart] = useState<ChartOpen>(null);
  // The table picker, open for a new table's line.
  const [tableLine, setTableLine] = useState<TableLine | null>(null);
  // Naming a new page, for the line `/page` was chosen on.
  const [pageLine, setPageLine] = useState<PageLine | null>(null);
  // The "/" menu's session, while one is open.
  const [slash, setSlash] = useState<SlashSession | null>(null);
  // Find and replace, while its bar is open.
  const [finding, setFinding] = useState<NotesFind | null>(null);
  const changed = useRef(onChange);
  const cited = useRef(onCite);
  const ready = useRef(onReady);
  const images = useRef(imageUrl);
  const pasted = useRef(onPasteImage);
  const paged = useRef(onPage);
  const upped = useRef(onUp);
  const templated = useRef(onTemplate);
  templated.current = onTemplate;
  paged.current = onPage;
  upped.current = onUp;
  images.current = imageUrl;
  pasted.current = onPasteImage;
  changed.current = onChange;
  cited.current = onCite;
  ready.current = onReady;

  // Read once per generation: a new value of `text` alone must not rebuild the view.
  const starting = useRef(text);
  starting.current = text;
  const titled = useRef(heading);
  titled.current = heading;

  useEffect(() => {
    const parent = host.current;

    if (parent === null) {
      return undefined;
    }

    const built = new EditorView({
      parent,
      state: EditorState.create({
        doc: starting.current,
        extensions: notesExtensions({
          page,
          heading: titled.current,
          onCite: (id) => {
            cited.current(id);
          },
          onPage: (id) => {
            paged.current(id);
          },
          onUp: () => {
            upped.current();
          },
          onNewPage: setPageLine,
          imageUrl: (src) => images.current(src),
          keepImage: () => pasted.current,
          onChart: (at) => {
            setChart({ at, failure: null });
          },
          onTable: setTableLine,
          onTemplate: (line) => {
            templated.current(line);
          },
          onUpdate: (update) => {
            setSlash(update.state.field(slashSession, false) ?? null);
            setFinding(update.state.field(notesFind, false) ?? null);

            if (update.docChanged) {
              changed.current(update.state.doc.toString());
              setCurrent(update.state.doc.toString());
            }

            const picked = update.transactions.some((transaction) => transaction.annotation(pickedByHandle) === true);

            if (update.selectionSet || update.focusChanged || update.docChanged || picked) {
              setFormat(formatOf(update.view, picked));
            }
          },
        }),
      }),
    });

    view.current = built;
    setCurrent(built.state.doc.toString());
    // Known from the start, so formatting docked open is there before anything is typed.
    setFormat({ at: null, state: formatStateOf(built), selected: false, inCell: false });

    // A table cell's selection is the browser's, not the editor's, so it is followed here.
    const followCell = () => {
      const cell = cellFormatting(built);

      if (cell !== null || inCell.current) {
        setFormat(cell ?? formatOf(built, false));
      }

      inCell.current = cell !== null;
    };

    built.dom.ownerDocument.addEventListener("selectionchange", followCell);
    setViewReady(true);
    ready.current();

    return () => {
      built.dom.ownerDocument.removeEventListener("selectionchange", followCell);
      built.destroy();
      view.current = null;
      setViewReady(false);
    };
  }, [generation]);

  // The notes laid out as a page, or beside a document, as the pane changes between the
  // two — without rebuilding the editor.
  useEffect(() => {
    view.current?.dispatch({ effects: pageLayout.reconfigure(layoutFor(page)) });
  }, [page]);

  // A rename or new tags redraw the heading in place, keeping the cursor and the history.
  useEffect(() => {
    view.current?.dispatch({ effects: setHeading.of({ title: heading.title, meta: heading.meta, up: heading.up }) });
  }, [heading.title, heading.meta, heading.up]);

  // Where each highlight's citation was last shown, so the next press moves on from it.
  const shown = useRef(new Map<string, number>());

  useEffect(() => {
    const editor = view.current;

    if (reveal === null || editor === null) {
      return;
    }

    const offsets = citationOffsets(editor.state.doc.toString(), reveal.id);
    const at = nextOccurrence(offsets, shown.current.get(reveal.id) ?? null);

    if (at === null) {
      return;
    }

    shown.current.set(reveal.id, at);
    // Scrolled to and flashed, but the selection is left alone: a cursor on the line would
    // turn a rendered citation back into its Markdown, which is not what "show me" means.
    editor.dispatch({ effects: [EditorView.scrollIntoView(at, { y: "center" }), flashLine.of(at)] });
  }, [reveal]);

  useNotesHandle(handle, view);

  return (
    <>
      {/* First, so docked formatting sits under the header, as the canvas draws it. */}
      {format !== null && (
        <NotesFormatting
          at={format.at}
          docked={formatting}
          onDismiss={() => {
            setFormat((current) => (current === null ? null : { ...current, at: null }));
          }}
          inCell={format.inCell}
          selected={format.selected}
          state={format.state}
          view={view}
        />
      )}
      {finding !== null && <NotesFindBar find={finding} view={view} />}
      <div className="notes-body" ref={body}>
        <div className="notes-editor" ref={host} />
        {viewReady && <BlockHandles box={body} text={current} view={view} />}
        {viewReady && <HeadingRail text={current} view={view} />}
      </div>
      {slash !== null && view.current !== null && <SlashMenu items={turnInto(view.current)} session={slash} view={view.current} />}
      <EditorDialogs
        chart={chart}
        onChart={setChart}
        onNewPage={onNewPage}
        onPageLine={setPageLine}
        onTableLine={setTableLine}
        pageLine={pageLine}
        tableLine={tableLine}
        view={view}
      />
    </>
  );
}
