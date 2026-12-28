/**
 * The converter notice's sentences (2026-12-27): counts and sizes said as a person would.
 */
import { describe, expect, it } from "vitest";

import { convertedNote, downloadProgress, megabytes, waitingHeadline } from "./converterWords";

describe("the converter's words", () => {
  it("gives sizes in decimal megabytes, as Finder does", () => {
    expect(megabytes(300_784_028)).toBe("301 MB");
    expect(megabytes(0)).toBe("0 MB");
  });

  it("never shows more received than the whole", () => {
    expect(downloadProgress(400_000_000, 300_784_028)).toBe("301 MB of 301 MB");
    expect(downloadProgress(150_392_014, 300_784_028)).toBe("150 MB of 301 MB");
  });

  it("counts the waiting documents in words for one and figures for more", () => {
    expect(waitingHeadline(1)).toBe("One document is waiting for the converter.");
    expect(waitingHeadline(3)).toBe("3 documents are waiting for the converter.");
  });

  it("says what converted and what was kept", () => {
    expect(convertedNote({ converted: 1, failed: 0 })).toBe("1 document is a PDF now.");
    expect(convertedNote({ converted: 2, failed: 1 })).toBe(
      "2 documents are PDFs now. 1 document could not be converted; its original is kept.",
    );
    expect(convertedNote({ converted: 0, failed: 2 })).toBe(
      "2 documents could not be converted; their originals are kept.",
    );
  });
});
