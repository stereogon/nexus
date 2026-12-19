/**
 * The posters' lecture deck (2026-12-18): a made-up distributed systems lecture on Raft, in
 * the shape of slides a student actually gets. The course, lecturer and term are invented.
 */
import type { Mark, Rgb, SamplePage } from "./samplePdf";

const W = 720;
const H = 405;
const NAVY: Rgb = [29, 53, 87];
const ORANGE: Rgb = [231, 111, 81];
const INK: Rgb = [34, 40, 49];
const GREY: Rgb = [120, 128, 140];
const TINT: Rgb = [232, 238, 247];

/** Roughly centres `text` on `x`; Helvetica averages a little over half its size a letter. */
function centred(text: string, x: number, y: number, size: number, bold = true, colour: Rgb = NAVY): Mark {
  return { kind: "text", text, x: x - text.length * size * (bold ? 0.29 : 0.26), y, size, face: bold ? "sansBold" : "sans", colour };
}

/** A content slide: the heading with its rule, the footer, and the slide's own marks. */
function slide(number: number, heading: string, marks: readonly Mark[]): SamplePage {
  return {
    width: W,
    height: H,
    marks: [
      { kind: "box", x: 0, y: 0, w: W, h: H, fill: [255, 255, 255] },
      { kind: "box", x: 0, y: H - 10, w: W, h: 10, fill: NAVY },
      { kind: "text", text: heading, x: 40, y: 340, size: 26, face: "sansBold", colour: NAVY },
      { kind: "line", from: [40, 328], to: [110, 328], colour: ORANGE, width: 3 },
      ...marks,
      { kind: "text", text: "CS 4410  Distributed Systems  |  Lecture 7", x: 40, y: 18, size: 9, colour: GREY },
      { kind: "text", text: String(number), x: 672, y: 18, size: 9, face: "sansBold", colour: GREY },
    ],
  };
}

function bullets(lines: readonly string[], top: number, gap = 36, size = 16): readonly Mark[] {
  return lines.flatMap((text, index): readonly Mark[] => {
    const y = top - index * gap;

    return [
      { kind: "box", x: 44, y: y + 3, w: 7, h: 7, fill: ORANGE, radius: 2 },
      { kind: "text", text, x: 62, y, size, colour: INK },
    ];
  });
}

function state(label: string, x: number, leader = false): readonly Mark[] {
  return [
    { kind: "box", x, y: 196, w: 150, h: 54, radius: 12, fill: leader ? NAVY : TINT, stroke: NAVY },
    centred(label, x + 75, 217, 17, true, leader ? [255, 255, 255] : NAVY),
  ];
}

function title(): SamplePage {
  const servers: readonly Mark[] = [0, 1, 2, 3, 4].flatMap((index): readonly Mark[] => {
    const x = 520 + (index % 3) * 54 + (index >= 3 ? 27 : 0);
    const y = index >= 3 ? 120 : 172;
    const leader = index === 1;

    return [
      { kind: "box", x, y, w: 40, h: 40, radius: 9, fill: leader ? ORANGE : [52, 82, 125] },
      centred(leader ? "L" : "F", x + 20, y + 14, 14, true, [255, 255, 255]),
    ];
  });

  return {
    width: W,
    height: H,
    marks: [
      { kind: "box", x: 0, y: 0, w: W, h: H, fill: NAVY },
      { kind: "box", x: 40, y: 262, w: 54, h: 4, fill: ORANGE },
      { kind: "text", text: "CS 4410  DISTRIBUTED SYSTEMS", x: 40, y: 280, size: 12, face: "sansBold", colour: ORANGE },
      { kind: "text", text: "Consensus and Raft", x: 40, y: 215, size: 40, face: "sansBold", colour: [255, 255, 255] },
      { kind: "text", text: "Lecture 7: how a cluster agrees on one log", x: 40, y: 180, size: 17, colour: [214, 224, 238] },
      { kind: "text", text: "Prof. Anika Moreau   |   Week 7, Autumn term", x: 40, y: 60, size: 11, colour: [170, 186, 210] },
      ...servers,
    ],
  };
}

function logRow(label: string, y: number, terms: readonly number[]): readonly Mark[] {
  const fills: readonly Rgb[] = [TINT, [222, 242, 228], [253, 232, 220]];

  return [
    { kind: "text", text: label, x: 40, y: y + 12, size: 13, face: "sansBold", colour: INK },
    ...terms.flatMap((term, index): readonly Mark[] => [
      { kind: "box", x: 150 + index * 62, y, w: 54, h: 36, radius: 6, fill: fills[term - 1] ?? TINT, stroke: [190, 200, 214] },
      centred(String(term), 177 + index * 62, y + 12, 14, true, INK),
    ]),
  ];
}

/** The deck's title slide, the cover the posters give the lectures they list but never open. */
export const titleSlide = title;

/**
 * The lecture's content slides. They start at the first so that nothing scrolls under the
 * document's glass header, which the screenshot harness cannot blur; and each highlighted
 * phrase ends its line, so its letter badge covers no word.
 */
export function lectureDeck(): readonly SamplePage[] {
  return [
    slide(1, "Why do we need consensus?", [
      ...bullets(
        [
          "Replicas must agree on one ordered log, even when machines fail.",
          "A majority quorum of n = 2f + 1 servers tolerates f failures.",
          "Safety: a committed entry is never lost or changed.",
          "Liveness: progress whenever a majority can talk to each other.",
        ],
        280,
      ),
      { kind: "box", x: 40, y: 50, w: 640, h: 44, radius: 10, fill: [253, 240, 235] },
      { kind: "text", text: "Raft splits the problem in three: leader election, log replication, safety.", x: 56, y: 66, size: 14, face: "sansBold", colour: [168, 70, 46] },
    ]),
    slide(2, "Leader election", [
      ...state("Follower", 50),
      ...state("Candidate", 285),
      ...state("Leader", 520, true),
      { kind: "line", from: [200, 223], to: [281, 223], colour: ORANGE, width: 2.2, arrow: true },
      { kind: "text", text: "timeout", x: 216, y: 232, size: 11, colour: GREY },
      { kind: "line", from: [435, 223], to: [516, 223], colour: ORANGE, width: 2.2, arrow: true },
      { kind: "text", text: "majority", x: 451, y: 232, size: 11, colour: GREY },
      { kind: "line", from: [595, 196], to: [595, 168], colour: GREY, width: 1.6 },
      { kind: "line", from: [595, 168], to: [125, 168], colour: GREY, width: 1.6 },
      { kind: "line", from: [125, 168], to: [125, 192], colour: GREY, width: 1.6, arrow: true },
      { kind: "text", text: "discovers a higher term", x: 300, y: 154, size: 11, colour: GREY },
      { kind: "text", text: "Election timeout is randomised, between 150 and 300 ms.", x: 40, y: 112, size: 15, colour: INK },
      { kind: "text", text: "Split votes are rare, but not impossible.", x: 40, y: 86, size: 15, colour: INK },
      { kind: "text", text: "Each server votes at most once per term.", x: 40, y: 60, size: 15, colour: INK },
    ]),
    slide(3, "Log replication", [
      ...logRow("Leader", 240, [1, 1, 1, 2, 3, 3, 3]),
      ...logRow("Follower A", 192, [1, 1, 1, 2, 3, 3]),
      ...logRow("Follower B", 144, [1, 1, 1, 2]),
      { kind: "line", from: [520, 286], to: [520, 132], colour: ORANGE, width: 2 },
      { kind: "text", text: "committed", x: 452, y: 290, size: 11, face: "sansBold", colour: ORANGE },
      { kind: "text", text: "An entry is committed once a majority stores it: here, through index 6.", x: 40, y: 92, size: 15, colour: INK },
    ]),
    slide(4, "For the exam", [
      ...bullets(
        [
          "Trace an election with a split vote, term by term.",
          "Explain why a leader never overwrites its own log.",
          "Show which entries survive when the leader crashes.",
        ],
        270,
      ),
    ]),
    slide(5, "Next week: Byzantine faults", [
      ...bullets(["What if a server lies, not just stops?", "Why 3f + 1 replicas, and what PBFT pays for it."], 270),
    ]),
  ];
}
