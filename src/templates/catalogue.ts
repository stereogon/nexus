/**
 * The templates Nexus comes with (2026-12-29), from the design canvas "Nexus — Note templates".
 *
 * Twelve, one or more for each way Nexus is used: studying lectures, reading research, reading
 * for its own sake, work documents, planning, and everyday notes. The use cases, the sources
 * behind them and what was left out are recorded in `PROGRESS.md` (2026-12-28).
 *
 * Each body is a Markdown file in `built-in/`, read in by Vite at build time, so the text can
 * be read and edited as the note it will become. None repeats the title or the date: the notes
 * pane already draws both above the writing.
 */

/** The kinds the picker groups by, in its order. Your own templates are a kind of their own. */
export const TEMPLATE_KINDS = ["Study", "Research", "Reading", "Work", "Planning", "Everyday"] as const;
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];

export interface Template {
  /** Stable: never reworded once shipped, since a suggestion or a test may name it. */
  readonly id: string;
  readonly name: string;
  /** `null` for one of your own. */
  readonly kind: TemplateKind | null;
  /** What it is for, in a line; empty for one of your own. */
  readonly description: string;
  /** The Markdown, with fill-ins (`templateFill.ts`). */
  readonly body: string;
}

const BODIES = import.meta.glob<string>("./built-in/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** A built-in's body, which the build has to have read; missing is a fault in this file. */
function bodyOf(id: string): string {
  const body = BODIES[`./built-in/${id}.md`];
  if (body === undefined) {
    throw new Error(`The built-in template "${id}" has no file in src/templates/built-in.`);
  }

  return body;
}

function builtIn(id: string, name: string, kind: TemplateKind, description: string): Template {
  return { id, name, kind, description, body: bodyOf(id) };
}

export const BUILT_IN_TEMPLATES: readonly Template[] = [
  builtIn(
    "lecture-notes",
    "Lecture notes (Cornell)",
    "Study",
    "Notes as you go, questions to test yourself, a summary in your own words.",
  ),
  builtIn("revision-sheet", "Revision sheet", "Study", "Every exam point on one page, with what you still cannot answer."),
  builtIn("problem-set", "Problem set", "Study", "Each question, your working, and where you got stuck."),
  builtIn("paper-summary", "Paper summary", "Research", "The claim, the method and the evidence, the same way every time."),
  builtIn("literature-matrix", "Literature matrix", "Research", "Sources side by side, a column for each question you ask."),
  builtIn("reading-log", "Reading log", "Reading", "What you read, when, and how far, kept going."),
  builtIn("book-notes", "Book notes", "Reading", "Big ideas, quotes with their pages, and a verdict."),
  builtIn("document-review", "Document review", "Work", "Issues against the page, questions, and what happens next."),
  builtIn("meeting-notes", "Meeting notes", "Work", "The agenda, what was decided, and who does what."),
  builtIn("project-plan", "Project plan", "Planning", "What done looks like, milestones, risks and next actions."),
  builtIn("weekly-review", "Weekly review", "Planning", "What got done, what did not, and next week's three."),
  builtIn("daily-journal", "Daily journal", "Everyday", "A few prompts, so the page is not blank."),
];

/** What is open beside the notes, which decides the three templates suggested. */
export type NotesBeside = "slides" | "pdf" | "word" | "nothing";

const SUGGESTED: Readonly<Record<NotesBeside, readonly string[]>> = {
  slides: ["lecture-notes", "revision-sheet", "problem-set"],
  pdf: ["paper-summary", "document-review", "book-notes"],
  word: ["document-review", "meeting-notes", "paper-summary"],
  nothing: ["daily-journal", "meeting-notes", "weekly-review"],
};

/** The three built-ins offered in empty notes beside `beside`, best first. */
export function suggestedTemplates(beside: NotesBeside): readonly Template[] {
  return SUGGESTED[beside].flatMap((id) => BUILT_IN_TEMPLATES.filter((template) => template.id === id));
}
