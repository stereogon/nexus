/**
 * What the converter's notice says (2026-12-27), kept apart from the component so the
 * sentences can be checked: a count and a size said wrongly would be the first thing
 * someone reads.
 */
import type { Converted } from "../ipc/converter";

/** A size as Finder shows it: decimal megabytes, whole. */
export function megabytes(bytes: number): string {
  return `${String(Math.round(bytes / 1_000_000))} MB`;
}

/** The notice's headline, for `waiting` documents. */
export function waitingHeadline(waiting: number): string {
  return waiting === 1
    ? "One document is waiting for the converter."
    : `${String(waiting)} documents are waiting for the converter.`;
}

/** How far the download has got. */
export function downloadProgress(received: number, total: number): string {
  return `${megabytes(Math.min(received, total))} of ${megabytes(total)}`;
}

/** The confirmation once the waiting documents have been converted. */
export function convertedNote({ converted, failed }: Converted): string {
  const made = converted === 1 ? "1 document is a PDF now." : `${String(converted)} documents are PDFs now.`;
  const kept =
    failed === 1
      ? "1 document could not be converted; its original is kept."
      : `${String(failed)} documents could not be converted; their originals are kept.`;

  if (failed === 0) {
    return made;
  }

  return converted === 0 ? kept : `${made} ${kept}`;
}
