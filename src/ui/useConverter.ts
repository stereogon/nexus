/**
 * Getting the converter and converting what waited for it, from the window (2026-12-27).
 *
 * One click runs the whole thing: download, unpack, then convert every waiting document and
 * re-read the vault so they open. Each step's state is what the notice draws; a failure stops
 * at its own sentence with a way to try again, and the documents keep waiting meanwhile.
 */
import { useCallback, useEffect, useState } from "react";

import {
  cancelConverterInstall,
  type ConverterStatus,
  converterStatus,
  convertWaiting,
  installConverter,
} from "../ipc/converter";
import { asCommandError, type CommandError } from "../ipc/vault";
import { convertedNote } from "./converterWords";

export type ConverterPhase =
  | { readonly kind: "offer" }
  | { readonly kind: "downloading"; readonly received: number }
  | { readonly kind: "unpacking" }
  | { readonly kind: "converting" }
  | { readonly kind: "failed"; readonly error: CommandError };

export interface Converter {
  /** What this Mac has, or `null` until it is known. */
  readonly status: ConverterStatus | null;
  readonly phase: ConverterPhase;
  /** Downloads the converter if it is missing, then converts what is waiting. */
  readonly start: () => void;
  /** Stops the download; what arrived is kept for next time. */
  readonly cancel: () => void;
}

/**
 * The converter for `vault`, where `waiting` documents need it. `against` is the vault's own
 * way of making a change and re-reading it, so converted documents become openable.
 */
export function useConverter(
  vault: string,
  waiting: number,
  against: (vault: string, act: () => Promise<string | null>) => void,
): Converter {
  const [status, setStatus] = useState<ConverterStatus | null>(null);
  const [phase, setPhase] = useState<ConverterPhase>({ kind: "offer" });

  // Asked again when the number waiting changes: an import may have just added one, and
  // LibreOffice may have been installed by hand in the meantime.
  useEffect(() => {
    const session = { live: true };

    if (waiting > 0) {
      converterStatus().then(
        (found) => {
          if (session.live) {
            setStatus(found);
          }
        },
        (thrown: unknown) => {
          if (session.live) {
            setPhase({ kind: "failed", error: asCommandError(thrown) });
          }
        },
      );
    }

    return () => {
      session.live = false;
    };
  }, [waiting]);

  const convert = useCallback(async () => {
    setPhase({ kind: "converting" });
    const converted = await convertWaiting(vault);

    setPhase({ kind: "offer" });
    against(vault, () => Promise.resolve(convertedNote(converted)));
  }, [vault, against]);

  const start = useCallback(() => {
    if (status === null) {
      return;
    }

    void (async () => {
      try {
        if (!status.installed) {
          setPhase({ kind: "downloading", received: 0 });
          const outcome = await installConverter((received) => {
            setPhase(
              received >= status.downloadBytes ? { kind: "unpacking" } : { kind: "downloading", received },
            );
          });

          if (outcome === "cancelled") {
            setPhase({ kind: "offer" });
            return;
          }

          setStatus({ ...status, installed: true });
        }

        await convert();
      } catch (thrown: unknown) {
        setPhase({ kind: "failed", error: asCommandError(thrown) });
      }
    })();
  }, [status, convert]);

  const cancel = useCallback(() => {
    void cancelConverterInstall();
  }, []);

  return { status, phase, start, cancel };
}
