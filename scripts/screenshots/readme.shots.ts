/**
 * The README's screenshots, drawn from the sample fixture into `docs/screenshots/`: the Native
 * layout in the Lagoon theme, every one (the user, 2026-12-18). Lagoon has no dark form, so
 * the dark workspace that was here gave its place to the highlights page. Each is laid into
 * a poster (`poster.html`) under a headline, to be the README's marketing pictures.
 */
import { expect, test, type Page } from "@playwright/test";

import type { Annotation } from "../../src/ipc/annotations";
import { READING, standardFixture } from "../../e2e/fixture";
import { openLecture, openNexus } from "../../e2e/nexus";
import { poster } from "./poster";

const OUT = "docs/screenshots";

const highlight = (id: string, semantic: "key" | "exam" | "definition", y: number, width: number): Annotation => ({
  kind: "textHighlight",
  id,
  page: 1,
  semantic,
  quote: "Body text on page 1",
  rects: [{ x: 0.08, y, width, height: 0.07 }],
  createdAt: "2026-11-07T09:00:00.000Z",
  updatedAt: "2026-11-07T09:00:00.000Z",
});

const NOTES = [
  "## Leader election",
  "",
  "A node becomes a **candidate** when it hears nothing for a ==randomised timeout==.",
  "",
  '> 📌 **[Page 1](cite://hl-key)**: *"Body text on page 1"*',
  "",
  "- [x] Read the paper's section 5",
  "- [ ] Work through the ==split vote=={exam} example",
  "",
  "```ts",
  "const quorum = Math.floor(nodes / 2) + 1;",
  "```",
  "",
  "Terms only ever increase: $t_{n+1} > t_n$.",
].join("\n");

async function open(page: Page): Promise<void> {
  await openNexus(page, {
    ...standardFixture(),
    layout: "native",
    notes: { [READING.directory]: NOTES },
    annotations: { [READING.directory]: [highlight("hl-key", "key", 0.25, 0.35), highlight("hl-exam", "exam", 0.1, 0.28)] },
  });
  await openLecture(page, READING.title);
  await expect(page.locator(".md-citation")).toBeVisible();
  await expect(page.locator(".md-math .katex")).toBeVisible();
}

async function theme(page: Page, name: RegExp): Promise<void> {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("radio", { name }).click();
  await page.keyboard.press("Escape");
}

/** Away from every control, so no hover state is in the picture. */
async function rest(page: Page): Promise<void> {
  await page.mouse.move(2, 450);
  await page.waitForTimeout(400);
}

const LAGOON = /^Lagoon/u;

test("workspace", async ({ page }) => {
  await open(page);
  await theme(page, LAGOON);
  await rest(page);
  await poster(page, `${OUT}/workspace.jpg`, {
    headline: "Read on the left. Write on the right.",
    line: "Highlight a page, link it to your notes, and jump back to that exact spot. Plain files in a folder you choose; nothing leaves your Mac.",
  });
});

test("highlights", async ({ page }) => {
  await open(page);
  await theme(page, LAGOON);
  await page.getByRole("button", { name: /Highlights|Library/u }).first().click();
  await rest(page);
  await poster(page, `${OUT}/highlights.jpg`, {
    headline: "Every highlight, in one place.",
    line: "Key ideas, definitions, exam points and questions from every document, gathered on one page and filtered in a click.",
  });
});

test("themes", async ({ page }) => {
  await open(page);
  await theme(page, LAGOON);
  await page.getByRole("button", { name: "Settings" }).click();
  await rest(page);
  await poster(page, `${OUT}/themes.jpg`, {
    headline: "Twenty-five themes. Make it yours.",
    line: "Each in its own colours, light and dark, with fonts and page tones from Printed to Night.",
  });
});

test("search", async ({ page }) => {
  await open(page);
  await theme(page, LAGOON);
  await page.keyboard.press("Meta+p");
  await page.keyboard.type("process");
  await rest(page);
  await poster(page, `${OUT}/search.jpg`, {
    headline: "⌘P finds anything.",
    line: "Documents, notes and folders, as you type, and open where the words are.",
  });
});

const WRITING = [
  "## Why a log?",
  "",
  'A follower <span color="green">only appends</span>: a ==committed entry== is never rewritten.',
  "",
  "> [!TIP]",
  '> A leader with a <span color="red_bg">stale term</span> steps down the moment it hears a higher one.',
  "",
  "| Role | Sends | On timeout |",
  "|---|---|---|",
  "| Follower | nothing | becomes a candidate |",
  "| Candidate | votes | starts a new term |",
  "| Leader | heartbeats | — |",
].join("\n");

test("notes", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native", notes: { [READING.directory]: WRITING } });
  await openLecture(page, READING.title);
  await expect(page.locator(".md-paint").first()).toBeVisible();
  await theme(page, LAGOON);
  await page.getByRole("button", { name: "Notes only" }).click();
  await rest(page);
  await poster(page, `${OUT}/notes.jpg`, {
    headline: "Notes that look the part.",
    line: "Coloured words, callouts, tables, formulas and code, written in plain Markdown.",
  });
});
