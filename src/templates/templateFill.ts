/**
 * Filling in a template's blanks (2026-12-29).
 *
 * A template is Markdown with a few names in double braces, replaced when a note is started
 * from it: `{{title}}`, `{{date}}`, `{{document}}` and `{{folder}}`, and `{{cursor}}`, which
 * is removed and says where typing starts. A name that is not one of these is left exactly as
 * written, so a template that means a literal `{{x}}` keeps it.
 */

/** What the blanks are filled with. */
export interface FillIns {
  /** The note's name. */
  readonly title: string;
  /** Today, in the person's time zone. */
  readonly today: Date;
  /** The document beside the notes, or `""` beside none. */
  readonly document: string;
  /** The folder the note is in, or `""` at the top of the vault. */
  readonly folder: string;
}

/** A filled-in template, and where typing starts in it. */
export interface Filled {
  readonly text: string;
  /** An offset into `text` (UTF-16, as the editor counts); the end if the template has none. */
  readonly cursor: number;
}

const CURSOR = "{{cursor}}";
const BLANK = /\{\{(title|date|document|folder|cursor)\}\}/g;

/** `today` as Nexus writes a date in a note: `29 Dec 2026`. */
export function noteDate(today: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(today);
}

/** `body` with its blanks filled in from `fillIns`. */
export function fillTemplate(body: string, fillIns: FillIns): Filled {
  const values: Readonly<Record<string, string>> = {
    title: fillIns.title,
    date: noteDate(fillIns.today),
    document: fillIns.document,
    folder: fillIns.folder,
  };

  let text = "";
  let cursor: number | null = null;
  let from = 0;
  for (const match of body.matchAll(BLANK)) {
    text += body.slice(from, match.index);
    const name = match[1] ?? "";
    if (match[0] === CURSOR) {
      // The first one says where typing starts; any later one is only removed.
      cursor ??= text.length;
    } else {
      text += values[name] ?? match[0];
    }
    from = match.index + match[0].length;
  }
  text += body.slice(from);

  return { text, cursor: cursor ?? text.length };
}

/**
 * Lines that belong to one item and would point at nothing in another: a citation of its
 * highlight (`cite://`), a link to one of its pages (`page://`), and a picture from its own
 * `assets/` folder.
 */
const BELONGS_TO_ITS_ITEM = /\]\((?:cite|page):\/\/|!\[[^\]]*\]\(assets\//;

/**
 * A note's text made back into a template, for "Save notes as a template…": today's date,
 * wherever it appears as Nexus writes it, becomes `{{date}}` again, so the template is not
 * stuck on the day it was saved, and lines that belong to the note's own item are left out.
 * Nothing else is guessed at.
 */
export function asTemplate(text: string, today: Date): string {
  const kept = text
    .split("\n")
    .filter((line) => !BELONGS_TO_ITS_ITEM.test(line))
    .join("\n");

  return kept.split(noteDate(today)).join("{{date}}");
}
