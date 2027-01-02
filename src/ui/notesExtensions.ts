/**
 * What the notes editor is built with (moved out of `NotesEditor` on 2026-11-09, unchanged,
 * so that file keeps to the view's life and what is drawn over it): history and keys,
 * GFM, the live preview and its widgets, pasting images and formatted text, the chart form's and the table
 * picker's openers, find and replace, the "/" menu, and the editing behaviour in `notes/editing.ts`.
 * Pages (2026-11-14) add three: a page link pressed, a page's way up, and `/page`.
 */
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { Compartment, type Extension } from "@codemirror/state";
import { drawSelection, EditorView, keymap, placeholder, type ViewUpdate } from "@codemirror/view";

import { chartOpener, type ChartAt } from "../notes/chartEditing";
import { citeLinks } from "../notes/citeLinks";
import { notesMarkdown } from "../notes/language";
import { noteEditing } from "../notes/editing";
import { lineFlash } from "../notes/flash";
import { findInNotes } from "../notes/findInNotes";
import { formatKeys } from "../notes/markSelection";
import { pageHeading, type PageHeading } from "../notes/pageHeading";
import { pageMaker, type PageLine } from "../notes/pageLinks";
import { pasteImages } from "../notes/pasteImage";
import { richPaste } from "../notes/richPaste";
import { selectionInColumn } from "../notes/selectionLayer";
import { plainPaste } from "../notes/plainPaste";
import { clipboardText } from "../ipc/clipboard";
import { slashCommands } from "../notes/slash";
import { livePreview } from "../notes/preview/field";
import { tablePicker, type TableLine } from "../notes/tableInsert";
import { templatePicker, type TemplateLine } from "../notes/templateInsert";
import { notePage, notesAppearance } from "../notes/theme";
import { turnInto } from "./blockMenus";

/**
 * Whether the notes are laid out as a page, centred under their title: a plain note, and a
 * document's notes shown alone (2026-11-09). Its own compartment so it can change without
 * rebuilding the editor, which would lose the cursor and the undo history.
 */
export const pageLayout = new Compartment();

/** The page layout for `page`. */
export const layoutFor = (page: boolean): Extension => (page ? notePage : []);

export interface NotesSetup {
  /** A plain note's whole page, rather than notes beside a document. */
  readonly page: boolean;
  readonly heading: PageHeading;
  readonly onCite: (id: string) => void;
  /** A page link was pressed. */
  readonly onPage: (id: string) => void;
  /** A page's way up was pressed. */
  readonly onUp: () => void;
  /** `/page` was chosen: ask for the new page's name, for this line. */
  readonly onNewPage: (line: PageLine) => void;
  readonly imageUrl: (src: string) => string | null;
  /** Keeps a pasted image, resolving to the path to link, or `null` if it was not kept. */
  readonly keepImage: () => (file: File) => Promise<string | null>;
  readonly onChart: (at: ChartAt) => void;
  readonly onTable: (line: TableLine) => void;
  /** `/template` was chosen: open the template picker, for this line. */
  readonly onTemplate: (line: TemplateLine) => void;
  readonly onUpdate: (update: ViewUpdate) => void;
}

export function notesExtensions(setup: NotesSetup): Extension {
  return [
    history(),
    // Ahead of the default keys, whose Escape only collapses the selection on a match.
    findInNotes,
    keymap.of([...formatKeys, ...defaultKeymap, ...historyKeymap]),
    // GitHub-flavoured: tables, strikethrough and task lists, which plain CommonMark
    // does not have. Without it a table was not even recognised (2026-11-05).
    notesMarkdown,
    EditorView.lineWrapping,
    // Drawn by the editor: WebKit did not paint its caret below the title (2026-11-07).
    drawSelection(),
    selectionInColumn,
    notesAppearance,
    pageLayout.of(layoutFor(setup.page)),
    pageHeading(setup.heading, setup.onUp),
    lineFlash,
    livePreview({ onCite: setup.onCite, imageUrl: setup.imageUrl, onPage: setup.onPage }),
    placeholder("Start writing. Beside a document, select text in it and choose “Link to notes” to cite it here."),
    citeLinks(setup.onCite),
    pasteImages(setup.keepImage),
    // After the image paste, which takes a pasted picture first.
    richPaste,
    plainPaste(clipboardText),
    chartOpener.of(setup.onChart),
    tablePicker.of(setup.onTable),
    templatePicker.of(setup.onTemplate),
    pageMaker.of(setup.onNewPage),
    // The "/" menu offers what `+`'s does. Ahead of the editing keys, so its Enter takes a
    // choice before Enter in formatted words (`enterKeys.ts`) is asked.
    slashCommands((view) => turnInto(view)),
    noteEditing,
    EditorView.updateListener.of(setup.onUpdate),
  ];
}
