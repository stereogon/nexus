/**
 * The converter's commands (2026-12-27), answered for a Playwright run.
 *
 * A download is held half way until the journey lets it finish
 * (`window.__NEXUS_E2E_CONVERTER__.finish()`) or the window cancels it, so the progress the
 * card shows can be looked at rather than raced past. Converting turns every waiting row into
 * an openable one; what conversion writes is Rust's, and tested there.
 */
import { z } from "zod";

import type { LectureRow } from "../../src/ipc/vault";
import type { Fixture } from "../fixture";
import type { Held } from "./folders";
import type { Handlers } from "./shared";

/** The release's size, as `lecture_convert::LIBREOFFICE` gives it (re-issued 2026-12-28). */
const DOWNLOAD_BYTES = 301_958_954;

/** What `install_converter` is sent: a channel the harness can post progress to. */
const ProgressArgs = z.object({
  progress: z.custom<{ readonly onmessage: (message: unknown) => void }>(
    (value) => typeof value === "object" && value !== null && "onmessage" in value,
  ),
});

type Outcome = "installed" | "cancelled";

export function converterHandlers(held: Held, fixture: Fixture): Handlers {
  let installed = fixture.converter === "installed";
  let settle: ((outcome: Outcome) => void) | null = null;

  window.__NEXUS_E2E_CONVERTER__ = {
    finish: () => {
      settle?.("installed");
    },
  };

  return {
    converter_status: () => ({ installed, version: "26.8.4", downloadBytes: DOWNLOAD_BYTES }),
    install_converter: async (args) => {
      const { progress } = ProgressArgs.parse(args);

      progress.onmessage(Math.round(DOWNLOAD_BYTES / 2));
      const outcome = await new Promise<Outcome>((resolve) => {
        settle = resolve;
      });
      settle = null;

      if (outcome === "installed") {
        progress.onmessage(DOWNLOAD_BYTES);
        installed = true;
      }

      return outcome;
    },
    cancel_converter_install: () => {
      settle?.("cancelled");
      return null;
    },
    convert_waiting: () => {
      let converted = 0;
      const ready = (lecture: LectureRow): LectureRow => {
        if (lecture.conversion !== "queued") {
          return lecture;
        }

        converted += 1;
        return { ...lecture, conversion: "ready", documentReady: true };
      };

      held.lectures = held.lectures.map(ready);
      return { converted, failed: 0 };
    },
  };
}
