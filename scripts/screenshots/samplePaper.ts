/**
 * The posters' research paper (2026-12-18): two columns of Times, an abstract, a figure and
 * numbered sections, as a conference paper looks. The paper, its authors, their university
 * and every number in it are invented.
 */
import type { Mark, Rgb, SamplePage } from "./samplePdf";

const W = 612;
const H = 792;
const LEFT = 54;
const RIGHT = 315;
const COLUMN = 243;
const LEADING = 11.2;
const INK: Rgb = [24, 24, 24];

/**
 * Paragraphs set from `top` down a column, each given as its lines: set by hand rather than
 * wrapped, so that every highlighted phrase ends its line and its badge covers no word.
 */
type Paragraph = readonly string[] | { readonly heading: string };

function column(x: number, top: number, paragraphs: readonly Paragraph[]): { readonly marks: readonly Mark[]; readonly end: number } {
  const marks: Mark[] = [];
  let y = top;

  for (const paragraph of paragraphs) {
    if ("heading" in paragraph) {
      y -= 6;
      marks.push({ kind: "text", text: paragraph.heading, x, y, size: 10.5, face: "serifBold", colour: INK });
      y -= LEADING + 3;
      continue;
    }
    for (const [index, line] of paragraph.entries()) {
      marks.push({ kind: "text", text: line, x: x + (index === 0 ? 9 : 0), y, size: 9, face: "serif", colour: INK });
      y -= LEADING;
    }
  }

  return { marks, end: y };
}

/** Figure 1: p99 commit latency, Raft against lazy quorums, in three regions. */
function figure(x: number, top: number): readonly Mark[] {
  const regions = [
    { name: "us-east", raft: 182, lazy: 121 },
    { name: "eu-west", raft: 240, lazy: 150 },
    { name: "ap-south", raft: 311, lazy: 187 },
  ];
  const base = top - 150;
  const scale = 0.4;

  return [
    { kind: "box", x, y: base - 22, w: COLUMN, h: 178, stroke: [200, 200, 200] },
    { kind: "line", from: [x + 30, base], to: [x + COLUMN - 12, base], colour: [90, 90, 90], width: 0.8 },
    ...regions.flatMap((region, index): readonly Mark[] => {
      const at = x + 44 + index * 68;

      return [
        { kind: "box", x: at, y: base, w: 22, h: region.raft * scale, fill: [120, 140, 170] },
        { kind: "box", x: at + 24, y: base, w: 22, h: region.lazy * scale, fill: [214, 120, 60] },
        { kind: "text", text: region.name, x: at + 2, y: base - 12, size: 7.5, face: "sans", colour: [70, 70, 70] },
      ];
    }),
    { kind: "box", x: x + 40, y: top - 2, w: 8, h: 8, fill: [120, 140, 170] },
    { kind: "text", text: "Raft", x: x + 52, y: top - 1, size: 7.5, face: "sans", colour: [70, 70, 70] },
    { kind: "box", x: x + 90, y: top - 2, w: 8, h: 8, fill: [214, 120, 60] },
    { kind: "text", text: "Lazy quorums", x: x + 102, y: top - 1, size: 7.5, face: "sans", colour: [70, 70, 70] },
    { kind: "text", text: "Figure 1: p99 commit latency (ms) across three regions.", x, y: base - 36, size: 8, face: "serifItalic", colour: INK },
  ];
}

const ABSTRACT: Paragraph = [
  "Geo-replicated consensus pays for safety in tail latency:",
  "a leader must wait for a majority, and in a wide-area",
  "cluster that majority is often far away. We present lazy",
  "quorums, a variant of Raft that commits an entry once the",
  "nearest majority acknowledges it.",
  "The slow replicas catch up in the background, and lazy",
  "quorums keep Raft's safety argument intact. Across three",
  "regions, p99 commit latency falls by 38 percent.",
];

const INTRO: readonly Paragraph[] = [
  [
    "Consensus protocols such as Paxos and Raft let a set of",
    "servers agree on one ordered log despite failures. Their",
    "cost is the round trip to a majority, which a single slow",
    "or distant replica can dominate.",
  ],
  [
    "Deployments now span continents. A five-server cluster",
    "with replicas in Virginia, Ireland and Mumbai waits, on",
    "every write, for whichever two followers answer first,",
    "and the second of these is frequently an ocean away.",
  ],
  [
    "Our observation is simple: the leader does not need any",
    "particular majority, only some majority. A lazy quorum is",
    "the set of replicas closest to the leader by round trip.",
    "It is refreshed every few hundred milliseconds.",
  ],
];

const BACKGROUND: readonly Paragraph[] = [
  [
    "Raft elects a leader per term; the leader appends entries",
    "to its log and replicates them to followers. An entry is",
    "committed once stored on a majority, after which it can",
    "never be lost.",
  ],
  [
    "Round-trip measurements are compared across replicas, so",
    "the design assumes clocks are loosely synchronised.",
  ],
];

export function researchPaper(): readonly SamplePage[] {
  const left = column(LEFT, 500, [...INTRO]);
  const right = column(RIGHT, 424, [{ heading: "2  Background" }, ...BACKGROUND]);
  const pageTwoLeft = column(LEFT, 730, [{ heading: "3  Lazy quorums" }, ...INTRO.slice(1), ...BACKGROUND]);
  const pageTwoRight = column(RIGHT, 730, [{ heading: "4  Evaluation" }, ...INTRO, ...BACKGROUND.slice(0, 1)]);

  return [
    {
      width: W,
      height: H,
      marks: [
        { kind: "box", x: 0, y: 0, w: W, h: H, fill: [255, 255, 255] },
        { kind: "text", text: "Lazy Quorums: Cutting Tail Latency in", x: 160, y: 732, size: 17, face: "serifBold", colour: INK },
        { kind: "text", text: "Geo-Replicated Consensus", x: 214, y: 712, size: 17, face: "serifBold", colour: INK },
        { kind: "text", text: "Mira Okafor     Daniel Reyes     Hana Sato", x: 200, y: 684, size: 11, face: "serif", colour: INK },
        { kind: "text", text: "Northbridge University", x: 258, y: 670, size: 9.5, face: "serifItalic", colour: INK },
        { kind: "text", text: "Abstract", x: LEFT, y: 640, size: 10.5, face: "serifBold", colour: INK },
        ...column(LEFT, 624, [ABSTRACT]).marks.map((mark) => (mark.kind === "text" ? { ...mark, face: "serifItalic" as const } : mark)),
        { kind: "text", text: "1  Introduction", x: LEFT, y: 516, size: 10.5, face: "serifBold", colour: INK },
        ...left.marks,
        ...figure(RIGHT, 640),
        ...right.marks,
        { kind: "text", text: "1", x: 303, y: 36, size: 9, face: "serif", colour: INK },
      ],
    },
    {
      width: W,
      height: H,
      marks: [
        { kind: "box", x: 0, y: 0, w: W, h: H, fill: [255, 255, 255] },
        ...pageTwoLeft.marks,
        ...pageTwoRight.marks,
        { kind: "text", text: "2", x: 303, y: 36, size: 9, face: "serif", colour: INK },
      ],
    },
  ];
}
