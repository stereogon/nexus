import { describe, expect, it } from "vitest";

import { nameFor } from "../ui/TemplatePicker";
import { BUILT_IN_TEMPLATES, type Template } from "./catalogue";
import { everyTemplate, listed, shelfCounts } from "./pickerList";
import { startNotesWith, startUsed, waitingStart } from "./startingNotes";

const MINE: Template = { id: "own:Lab write-up", name: "Lab write-up", kind: null, description: "", body: "## Aim\n" };

describe("listed", () => {
  const all = everyTemplate([MINE]);

  it("lists the built-ins in their order, then the person's own", () => {
    expect(all.map((template) => template.id)).toEqual([...BUILT_IN_TEMPLATES.map((template) => template.id), MINE.id]);
  });

  it("keeps a shelf to its kind, and Yours to the person's own", () => {
    expect(listed(all, "Research", "").map((template) => template.id)).toEqual(["paper-summary", "literature-matrix"]);
    expect(listed(all, "Yours", "")).toEqual([MINE]);
  });

  it("finds by every word typed, in the name or the description, ignoring case", () => {
    expect(listed(all, "All", "EXAM page").map((template) => template.id)).toEqual(["revision-sheet"]);
    expect(listed(all, "All", "lab")).toEqual([MINE]);
    expect(listed(all, "Study", "meeting")).toEqual([]);
  });

  it("counts each shelf", () => {
    const counts = shelfCounts(all);

    expect(counts.get("All")).toBe(13);
    expect(counts.get("Study")).toBe(3);
    expect(counts.get("Yours")).toBe(1);
  });
});

describe("nameFor", () => {
  const today = new Date(2026, 11, 29);
  const byId = (id: string) => BUILT_IN_TEMPLATES.find((template) => template.id === id) ?? MINE;

  it("names a journal for its day and a weekly review for its week", () => {
    expect(nameFor(byId("daily-journal"), today)).toBe("29 Dec 2026");
    expect(nameFor(byId("weekly-review"), today)).toBe("Week of 29 Dec 2026");
  });

  it("otherwise uses the template's own name", () => {
    expect(nameFor(byId("meeting-notes"), today)).toBe("Meeting notes");
    expect(nameFor(MINE, today)).toBe("Lab write-up");
  });
});

describe("startingNotes", () => {
  it("offers a template to the note it was left for until those notes are written in", () => {
    startNotesWith("week-3/raft", { text: "## Notes\n", cursor: 9 });

    expect(waitingStart("week-3/paxos")).toBeNull();
    expect(waitingStart("week-3/raft")).toEqual({ text: "## Notes\n", cursor: 9 });
    expect(waitingStart("week-3/raft"), "asked twice, as StrictMode does").not.toBeNull();

    startUsed("week-3/paxos");
    expect(waitingStart("week-3/raft"), "another note's use changes nothing").not.toBeNull();
    startUsed("week-3/raft");
    expect(waitingStart("week-3/raft")).toBeNull();
  });

  it("keeps only the latest, since only the note on screen can be written into", () => {
    startNotesWith("a", { text: "first", cursor: 0 });
    startNotesWith("b", { text: "second", cursor: 0 });

    expect(waitingStart("a")).toBeNull();
    expect(waitingStart("b")?.text).toBe("second");
  });
});
