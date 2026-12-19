/**
 * The posters' vault (2026-12-18): a term's course folder and a reading list, with notes as a
 * keen student keeps them. Every course, person, paper and number is invented.
 */
import type { Fixture } from "../../e2e/fixture";
import type { LectureRow } from "../../src/ipc/vault";

import { lectureDeck, titleSlide } from "./sampleLecture";
import { researchPaper } from "./samplePaper";
import { linesOf, type SamplePage } from "./samplePdf";

function item(directory: string, title: string, course: string, week: string, sequence: string): LectureRow {
  return {
    directory,
    kind: "document",
    createdAt: "2026-10-28T09:00:00Z",
    title,
    number: null,
    numberInTitle: null,
    sequence,
    course,
    module: "",
    week,
    tags: [],
    conversion: "notRequired",
    documentReady: true,
  };
}

const COURSE = "Distributed Systems";

export const LECTURE = item("distributed-systems/07-consensus-raft", "Lecture 7 · Consensus and Raft", COURSE, "Week 7", "a3");
export const PAPER = item("reading-list/lazy-quorums", "Lazy Quorums (Okafor et al.)", "Reading list", "", "a1");

const ROWS: readonly LectureRow[] = [
  item("distributed-systems/05-replication", "Lecture 5 · Replication", COURSE, "Week 5", "a1"),
  item("distributed-systems/06-clocks", "Lecture 6 · Time, clocks and order", COURSE, "Week 6", "a2"),
  LECTURE,
  item("distributed-systems/08-byzantine", "Lecture 8 · Byzantine faults", COURSE, "Week 8", "a4"),
  item("distributed-systems/problem-set-4", "Problem set 4", COURSE, "Week 7", "a5"),
  PAPER,
  item("reading-list/gossip-at-scale", "Gossip at Scale: a field study", "Reading list", "", "a2"),
  item("reading-list/clock-bounds", "Clock Bounds Without Atomic Clocks", "Reading list", "", "a3"),
];

/** A phrase to highlight, found on its page by measuring the drawn text. */
export interface Target {
  readonly id: string;
  readonly directory: string;
  readonly page: number;
  readonly phrase: string;
  readonly semantic: "key" | "definition" | "exam" | "question";
}

export const TARGETS: readonly Target[] = [
  { id: "hl-quorum", directory: LECTURE.directory, page: 1, phrase: "majority quorum of n = 2f + 1 servers tolerates f failures.", semantic: "key" },
  { id: "hl-safety", directory: LECTURE.directory, page: 1, phrase: "a committed entry is never lost or changed.", semantic: "definition" },
  { id: "hl-timeout", directory: LECTURE.directory, page: 2, phrase: "Election timeout is randomised, between 150 and 300 ms.", semantic: "exam" },
  { id: "hl-split", directory: LECTURE.directory, page: 2, phrase: "Split votes are rare, but not impossible.", semantic: "question" },
  { id: "hl-commit", directory: LECTURE.directory, page: 3, phrase: "committed once a majority stores it: here, through index 6.", semantic: "key" },
  { id: "hl-nearest", directory: PAPER.directory, page: 1, phrase: "nearest majority acknowledges it.", semantic: "key" },
  { id: "hl-tail", directory: PAPER.directory, page: 1, phrase: "p99 commit latency falls by 38 percent.", semantic: "exam" },
  { id: "hl-lazy", directory: PAPER.directory, page: 1, phrase: "the set of replicas closest to the leader by round trip.", semantic: "definition" },
  { id: "hl-clocks", directory: PAPER.directory, page: 1, phrase: "assumes clocks are loosely synchronised.", semantic: "question" },
];

export const LECTURE_NOTES = [
  "## Leader election",
  "",
  "A follower that hears nothing for its ==election timeout== stands as a **candidate** and asks everyone for a vote.",
  "",
  '> 📌 **[Page 2](cite://hl-timeout)**: *"Election timeout is randomised, between 150 and 300 ms."*',
  "",
  "```mermaid",
  "graph LR",
  "  F[Follower] -->|timeout| C[Candidate]",
  "  C -->|majority| L[Leader]",
  "  L -->|higher term| F",
  "```",
  "",
  "A quorum of three lets five servers survive two failures.",
  "",
  "$$",
  "q = \\left\\lfloor \\frac{n}{2} \\right\\rfloor + 1",
  "$$",
  "",
  "> [!TIP]",
  '> Randomised timeouts make <span color="red">split votes</span> rare, not impossible.',
  "",
  "- [x] Re-watch lecture 6 on logical clocks",
  "- [ ] Problem set 4, Q2: trace the ==split vote=={exam} term by term",
  "",
  "## Log replication",
  "",
  "| | Leader | Follower A | Follower B |",
  "|---|---|---|---|",
  "| Last index | 7 | 6 | 4 |",
  "| Committed | 6 | 6 | 4 |",
].join("\n");

export const PAPER_NOTES = [
  "## The claim",
  "",
  "Commit on the **nearest** majority, not a fixed one: p99 latency falls by ==38%==.",
  "",
  '> 📌 **[Page 1](cite://hl-nearest)**: *"nearest majority acknowledges it."*',
  "",
  "```chart",
  '{"type":"bar","data":{"labels":["us-east","eu-west","ap-south"],"datasets":[{"label":"Raft","data":[182,240,311]},{"label":"Lazy","data":[121,150,187]}]}}',
  "```",
  "",
  "> [!WARNING]",
  "> Assumes ==loosely synchronised clocks=={question}. What happens under a partition?",
  "",
  "- [ ] Compare with the commit rule in Lecture 7, slide 4",
  "- [ ] Bring the latency table to Thursday's seminar",
].join("\n");

const DECK = lectureDeck();
const PAPER_PAGES = researchPaper();

/** A short title slide for the items the posters list but never open. */
const cover = (): readonly SamplePage[] => [titleSlide()];

/** Each item's drawn pages, by directory: what the PDF route serves. */
export const DOCUMENTS: Readonly<Record<string, readonly SamplePage[]>> = Object.fromEntries(
  ROWS.map((row) => [row.directory, row.directory === LECTURE.directory ? DECK : row.directory === PAPER.directory ? PAPER_PAGES : cover()]),
);

/** The vault as the suite's harness takes it; highlights are added once measured. */
export function sampleVault(annotations: Fixture["annotations"] = {}): Fixture {
  return {
    vault: "/Autumn term",
    lectures: ROWS,
    pages: Object.fromEntries(Object.entries(DOCUMENTS).map(([directory, pages]) => [directory, pages.map(linesOf)])),
    annotations,
    notes: { [LECTURE.directory]: LECTURE_NOTES, [PAPER.directory]: PAPER_NOTES },
    layout: "native",
  };
}
