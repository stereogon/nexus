/**
 * The canvas's "documents are waiting for LibreOffice" notice, made one click (2026-12-27).
 *
 * The canvas drew it with "How to install": a trip to a website, a second app to install,
 * and then the import to redo. Now Nexus fetches the converter itself, so the button says
 * what it does and how big it is, the card shows the download's progress in place, and the
 * waiting documents convert by themselves once it lands. Shown only while something is
 * waiting; "Not now" puts it away for the rest of this session.
 */
import { useState } from "react";

import { downloadProgress, megabytes, waitingHeadline } from "./converterWords";
import { useConverter } from "./useConverter";

export function ConverterNotice({
  vault,
  waiting,
  against,
}: {
  readonly vault: string;
  /** How many documents in the vault are waiting for a converter. */
  readonly waiting: number;
  readonly against: (vault: string, act: () => Promise<string | null>) => void;
}) {
  const [putAway, setPutAway] = useState(false);
  const { status, phase, start, cancel } = useConverter(vault, waiting, against);
  const busy = phase.kind === "downloading" || phase.kind === "unpacking" || phase.kind === "converting";

  if (status === null || (!busy && (waiting === 0 || putAway))) {
    return null;
  }

  return (
    <aside aria-label="Converter" className="converter-notice" role="status">
      <span aria-hidden="true" className="converter-mark">
        !
      </span>
      <div className="converter-body">
        <p className="converter-headline">{waitingHeadline(waiting)}</p>
        <Detail phase={phase} installed={status.installed} total={status.downloadBytes} />

        <div className="converter-actions">
          {phase.kind === "downloading" ? (
            <button className="secondary" onClick={cancel} type="button">
              Cancel
            </button>
          ) : busy ? null : (
            <>
              <button onClick={start} type="button">
                {phase.kind === "failed"
                  ? "Try again"
                  : status.installed
                    ? "Convert now"
                    : `Download converter · ${megabytes(status.downloadBytes)}`}
              </button>
              <button
                className="quiet"
                onClick={() => {
                  setPutAway(true);
                }}
                type="button"
              >
                Not now
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

/** The line under the headline, which is where each step says what is happening. */
function Detail({
  phase,
  installed,
  total,
}: {
  readonly phase: ReturnType<typeof useConverter>["phase"];
  readonly installed: boolean;
  readonly total: number;
}) {
  switch (phase.kind) {
    case "downloading":
      return (
        <>
          <p className="converter-text">Downloading the converter… {downloadProgress(phase.received, total)}</p>
          <progress aria-label="Converter download" className="converter-progress" max={total} value={phase.received} />
        </>
      );
    case "unpacking":
      return <p className="converter-text">Unpacking the converter…</p>;
    case "converting":
      return <p className="converter-text">Converting to PDF…</p>;
    case "failed":
      return <p className="converter-text">{phase.error.remediation}</p>;
    case "offer":
      return (
        <p className="converter-text">
          {installed
            ? "The converter is here, so they can become PDFs now. The originals are kept."
            : "PowerPoint and Word files become PDFs with LibreOffice. Nexus fetches it for you, once; the originals are safe meanwhile."}
        </p>
      );
  }
}
