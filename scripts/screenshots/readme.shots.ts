/**
 * The README's pictures, as marketing posters (2026-12-18, at the user's asking): the Native
 * layout in the Lagoon theme, on a made-up but believable term of study: a distributed
 * systems lecture deck, a research paper, and the notes a keen student keeps on them
 * (`sampleVault.ts`). Each shot is laid into `poster.html` under a headline.
 *
 * The suite's harness and mocked backend, so a picture can never contain anyone's real notes.
 */
import { expect, test, type Page } from "@playwright/test";

import { openLecture } from "../../e2e/nexus";

import { poster } from "./poster";
import { measuredHighlights, openSample } from "./sampleOpen";
import { LECTURE, PAPER } from "./sampleVault";

const OUT = "docs/screenshots";

async function open(page: Page, title: string): Promise<void> {
  const annotations = await measuredHighlights(page);

  await openSample(page, annotations);
  await theme(page, /^Lagoon/u);
  await openLecture(page, title);
  await expect(page.locator(".md-citation").first()).toBeVisible();
}

async function theme(page: Page, name: RegExp): Promise<void> {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("radio", { name }).click();
  await page.keyboard.press("Escape");
}

/** Away from every control, so no hover state is in the picture; and time to draw. */
async function rest(page: Page): Promise<void> {
  await page.mouse.move(2, 450);
  await page.waitForTimeout(900);
}

test("a lecture", async ({ page }) => {
  await open(page, LECTURE.title);
  await expect(page.locator(".md-diagram svg").first()).toBeVisible({ timeout: 15_000 });
  await rest(page);
  await poster(page, `${OUT}/workspace.jpg`, {
    headline: "Read on the left. Write on the right.",
    line: "Highlight a slide, cite it in your notes, and jump back to that exact spot. Plain files in a folder you choose; nothing leaves your Mac.",
  });
});

test("a paper", async ({ page }) => {
  await open(page, PAPER.title);
  await rest(page);
  await poster(page, `${OUT}/paper.jpg`, {
    headline: "Papers, taken apart properly.",
    line: "Mark the claim, the definition and the doubt. Charts, callouts and to-dos sit right beside the page they came from.",
  });
});

test("highlights", async ({ page }) => {
  await open(page, LECTURE.title);
  await page.getByRole("button", { name: /Highlights|Library/u }).first().click();
  await rest(page);
  await poster(page, `${OUT}/highlights.jpg`, {
    headline: "Every highlight, in one place.",
    line: "Key ideas, definitions, exam points and questions from every lecture and paper, gathered and filtered in a click.",
  });
});

test("search", async ({ page }) => {
  await open(page, LECTURE.title);
  await page.keyboard.press("Meta+p");
  await page.keyboard.type("quorum");
  await rest(page);
  await poster(page, `${OUT}/search.jpg`, {
    headline: "⌘P finds anything.",
    line: "Slides, papers, notes and folders, as you type, and opens right where the words are.",
  });
});

test("notes", async ({ page }) => {
  await open(page, LECTURE.title);
  await page.getByRole("button", { name: "Notes only" }).click();
  await rest(page);
  await poster(page, `${OUT}/notes.jpg`, {
    headline: "Notes that look the part.",
    line: "Diagrams, formulas, callouts, tables and to-dos, all in plain Markdown you own.",
  });
});

test("themes", async ({ page }) => {
  await open(page, LECTURE.title);
  await page.getByRole("button", { name: "Settings" }).click();
  await rest(page);
  await poster(page, `${OUT}/themes.jpg`, {
    headline: "Twenty-five themes. Make it yours.",
    line: "Each in its own colours, light and dark, with fonts and page tones from Printed to Night.",
  });
});

test("templates", async ({ page }) => {
  await open(page, LECTURE.title);
  // Headless WebKit draws no backdrop blur, so Native's glass showed the lecture behind the
  // picker as sharp as the picker itself. The app blurs it by 40px, nearly to one colour;
  // the theme's own surface stands in for that here, in the picture only.
  await page.addStyleTag({ content: ".search-window { background: var(--surface) !important; }" });
  await page.keyboard.press("Alt+Meta+KeyN");
  const picker = page.getByRole("dialog", { name: "New note from a template" });
  await picker.getByRole("button", { name: /^Study/u }).click();
  await picker.getByRole("option", { name: /Lecture notes \(Cornell\)/u }).click();
  await rest(page);
  await poster(page, `${OUT}/templates.jpg`, {
    headline: "Start from a template.",
    line: "Twelve for study, research, reading, work and planning, or save your own. Each fills in the date and the document, and puts you where to start typing.",
  });
});
