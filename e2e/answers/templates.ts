/**
 * The person's own templates (2026-12-29), answered for a Playwright run: kept in memory for
 * the run, starting from the fixture's, and numbered on a name already taken as
 * `lecture_fs::templates::save` numbers them. Where the files really go is Rust's, and tested
 * there (`crates/lecture-fs/tests/templates.rs`).
 */
import { z } from "zod";

import type { Fixture } from "../fixture";
import type { Handlers } from "./shared";

const SaveArgs = z.object({ name: z.string(), body: z.string() });

export function templateHandlers(fixture: Fixture): Handlers {
  const own = new Map<string, string>(Object.entries(fixture.templates ?? {}));
  let shown = 0;

  window.__NEXUS_E2E_TEMPLATES__ = {
    saved: (name) => own.get(name) ?? null,
    shownInFinder: () => shown,
  };

  return {
    own_templates: () =>
      [...own]
        .map(([name, body]) => ({ name, body }))
        .sort((left, right) => left.name.toLowerCase().localeCompare(right.name.toLowerCase())),
    save_template: (args) => {
      const { name, body } = SaveArgs.parse(args);
      const taken = (candidate: string) =>
        [...own.keys()].some((held) => held.toLowerCase() === candidate.toLowerCase());
      let saved = name.trim();
      for (let number = 2; taken(saved); number += 1) {
        saved = `${name.trim()} ${String(number)}`;
      }
      own.set(saved, body);

      return saved;
    },
    show_templates: () => {
      shown += 1;
      return null;
    },
  };
}
