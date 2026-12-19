/**
 * Writes the posters' sample documents (2026-12-18): a lecture deck and a research paper that
 * look like the real thing, with colour, boxes, arrows and several typefaces. The suite's own
 * `e2e/pdf.ts` writes plain lines of Helvetica, which is all a journey needs; a poster has to
 * look like something a student would actually open.
 *
 * The fourteen standard fonts only, so nothing is embedded and pdf.js draws them from the data
 * the app bundles. ASCII only, as `e2e/pdf.ts` is, so a string's length is its byte length and
 * the cross-reference offsets are exact: anything else is refused rather than written wrong.
 */
import type { Line } from "../../e2e/fixture";

export type Rgb = readonly [number, number, number];
export type Face = "sans" | "sansBold" | "serif" | "serifBold" | "serifItalic" | "mono";

export type Mark =
  | { readonly kind: "text"; readonly text: string; readonly x: number; readonly y: number; readonly size: number; readonly face?: Face; readonly colour?: Rgb }
  | { readonly kind: "box"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly fill?: Rgb; readonly stroke?: Rgb; readonly radius?: number }
  | { readonly kind: "line"; readonly from: readonly [number, number]; readonly to: readonly [number, number]; readonly colour: Rgb; readonly width: number; readonly arrow?: boolean };

export interface SamplePage {
  readonly width: number;
  readonly height: number;
  readonly marks: readonly Mark[];
}

const FONTS: Readonly<Record<Face, { readonly key: string; readonly base: string }>> = {
  sans: { key: "F1", base: "Helvetica" },
  sansBold: { key: "F2", base: "Helvetica-Bold" },
  serif: { key: "F3", base: "Times-Roman" },
  serifBold: { key: "F4", base: "Times-Bold" },
  serifItalic: { key: "F5", base: "Times-Italic" },
  mono: { key: "F6", base: "Courier" },
};

const FACES = Object.keys(FONTS) as readonly Face[];

function ascii(text: string): string {
  if (!/^[\x20-\x7e]*$/u.test(text)) {
    throw new Error(`Sample PDF text must be printable ASCII: ${JSON.stringify(text)}`);
  }

  return text.replace(/[\\()]/gu, (character) => `\\${character}`);
}

const number = (value: number): string => String(Math.round(value * 100) / 100);
const colour = ([r, g, b]: Rgb): string => [r, g, b].map((channel) => number(channel / 255)).join(" ");

/** A rectangle's path, its corners rounded with the usual quarter-circle Bezier. */
function boxPath(x: number, y: number, w: number, h: number, radius: number): string {
  if (radius <= 0) {
    return `${number(x)} ${number(y)} ${number(w)} ${number(h)} re`;
  }
  const r = Math.min(radius, w / 2, h / 2);
  const k = r * 0.5523;
  const [right, top] = [x + w, y + h];

  return [
    `${number(x + r)} ${number(y)} m`,
    `${number(right - r)} ${number(y)} l`,
    `${number(right - r + k)} ${number(y)} ${number(right)} ${number(y + r - k)} ${number(right)} ${number(y + r)} c`,
    `${number(right)} ${number(top - r)} l`,
    `${number(right)} ${number(top - r + k)} ${number(right - r + k)} ${number(top)} ${number(right - r)} ${number(top)} c`,
    `${number(x + r)} ${number(top)} l`,
    `${number(x + r - k)} ${number(top)} ${number(x)} ${number(top - r + k)} ${number(x)} ${number(top - r)} c`,
    `${number(x)} ${number(y + r)} l`,
    `${number(x)} ${number(y + r - k)} ${number(x + r - k)} ${number(y)} ${number(x + r)} ${number(y)} c`,
    "h",
  ].join(" ");
}

function draw(mark: Mark): string {
  switch (mark.kind) {
    case "text": {
      const font = FONTS[mark.face ?? "sans"];

      return `${colour(mark.colour ?? [20, 20, 20])} rg BT /${font.key} ${number(mark.size)} Tf ${number(mark.x)} ${number(mark.y)} Td (${ascii(mark.text)}) Tj ET`;
    }
    case "box": {
      const path = boxPath(mark.x, mark.y, mark.w, mark.h, mark.radius ?? 0);
      const paint = mark.fill !== undefined && mark.stroke !== undefined ? "B" : mark.fill !== undefined ? "f" : "S";

      return `${mark.fill === undefined ? "" : `${colour(mark.fill)} rg `}${mark.stroke === undefined ? "" : `${colour(mark.stroke)} RG 1 w `}${path} ${paint}`;
    }
    case "line": {
      const [x1, y1] = mark.from;
      const [x2, y2] = mark.to;
      const stroke = `${colour(mark.colour)} RG ${number(mark.width)} w ${number(x1)} ${number(y1)} m ${number(x2)} ${number(y2)} l S`;

      if (mark.arrow !== true) {
        return stroke;
      }
      // A filled head, eight points long, pointing along the line.
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const at = (turn: number): string => `${number(x2 - 8 * Math.cos(angle + turn))} ${number(y2 - 8 * Math.sin(angle + turn))}`;

      return `${stroke} ${colour(mark.colour)} rg ${number(x2)} ${number(y2)} m ${at(0.45)} l ${at(-0.45)} l h f`;
    }
  }
}

/** The PDF's bytes, as a string of ASCII. */
export function samplePdf(pages: readonly SamplePage[]): string {
  // Objects: 1 catalog, 2 page tree, 3..8 the six fonts, then a page and its contents each.
  const firstPage = 3 + FACES.length;
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${String(firstPage + index * 2)} 0 R`).join(" ")}] /Count ${String(pages.length)} >>`,
    ...FACES.map((face) => `<< /Type /Font /Subtype /Type1 /BaseFont /${FONTS[face].base} /Encoding /WinAnsiEncoding >>`),
  ];
  const fontTable = FACES.map((face, index) => `/${FONTS[face].key} ${String(3 + index)} 0 R`).join(" ");

  for (const [index, page] of pages.entries()) {
    const stream = page.marks.map(draw).join("\n");

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${String(page.width)} ${String(page.height)}] ` +
        `/Resources << /Font << ${fontTable} >> >> /Contents ${String(firstPage + index * 2 + 1)} 0 R >>`,
    );
    objects.push(`<< /Length ${String(stream.length)} >>\nstream\n${stream}\nendstream`);
  }

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];

  for (const [index, object] of objects.entries()) {
    offsets.push(body.length);
    body += `${String(index + 1)} 0 obj\n${object}\nendobj\n`;
  }
  const xref = body.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`);

  return `${body}xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n${entries.join("")}trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(xref)}\n%%EOF\n`;
}

/** A page's words as the suite's fixture holds them, so search and the page count agree. */
export function linesOf(page: SamplePage): readonly Line[] {
  return page.marks.flatMap((mark) => (mark.kind === "text" ? [{ text: mark.text, x: mark.x, y: mark.y, size: mark.size }] : []));
}
