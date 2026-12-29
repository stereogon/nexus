/**
 * A filled-in template waiting for a note that is still opening (2026-12-29).
 *
 * "Make note" in the picker creates a note and opens it; its editor exists only once the note
 * has loaded, a moment later and two components away. So the picker leaves the template here
 * under the new note's folder, and the notes pane starts from it when that note's empty notes
 * are on screen, and lets it go once they hold something. A one-slot mailbox: a second note
 * made before the first has opened replaces it, which is right, since only the note on screen
 * can be written into.
 */
import type { Filled } from "./templateFill";

let waiting: { readonly directory: string; readonly filled: Filled } | null = null;

/** Leaves `filled` for the note at `directory` to start from when it opens. */
export function startNotesWith(directory: string, filled: Filled): void {
  waiting = { directory, filled };
}

/**
 * The template left for `directory`, or `null`; still left, so asking again gives it again.
 *
 * Looked at rather than taken, because React's StrictMode runs an effect, undoes it and runs
 * it again: a template taken by the first run would be written into an editor that is then
 * thrown away. It is cleared by [`startUsed`] once the notes really hold something.
 */
export function waitingStart(directory: string): Filled | null {
  return waiting !== null && waiting.directory === directory ? waiting.filled : null;
}

/** The notes at `directory` are written in now, so nothing waits for them any more. */
export function startUsed(directory: string): void {
  if (waiting?.directory === directory) {
    waiting = null;
  }
}
