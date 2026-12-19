/**
 * Opens the posters' vault (2026-12-18): the suite's harness, with the sample documents
 * served in place of its plain test decks, and highlights placed by measuring where each
 * phrase was actually drawn, so none is guessed into the wrong place.
 */
import type { Page } from "@playwright/test";

import type { Fixture } from "../../e2e/fixture";
import { openLecture, openNexus } from "../../e2e/nexus";
import type { Annotation } from "../../src/ipc/annotations";

import { samplePdf } from "./samplePdf";
import { DOCUMENTS, LECTURE, PAPER, sampleVault, TARGETS, type Target } from "./sampleVault";

/** The vault, its documents drawn by `samplePdf`; routes added later are asked first. */
export async function openSample(page: Page, annotations: Fixture["annotations"] = {}): Promise<void> {
  await openNexus(page, sampleVault(annotations));
  await page.route("http://asset.localhost/**", async (route) => {
    const directory = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
    const pages = DOCUMENTS[directory];

    if (pages === undefined) {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/pdf",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: samplePdf(pages),
    });
  });
}

/** Where `target.phrase` was drawn, as fractions of its page. */
async function measure(page: Page, target: Target): Promise<Annotation> {
  const sheet = page.locator(`.pdf-page[data-page="${String(target.page - 1)}"]`);

  await sheet.scrollIntoViewIfNeeded();
  await sheet.locator(".textLayer span", { hasText: target.phrase }).first().waitFor();
  const rects = await sheet.evaluate((element, phrase) => {
    const span = [...element.querySelectorAll(".textLayer span")].find((candidate) => candidate.textContent?.includes(phrase) === true);
    const text = span?.firstChild;

    if (span === undefined || text === null || text === undefined) {
      throw new Error(`"${phrase}" is not on the page.`);
    }
    const start = text.textContent?.indexOf(phrase) ?? -1;
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, start + phrase.length);
    const box = element.getBoundingClientRect();
    const drawn = range.getBoundingClientRect();

    return [{ x: (drawn.left - box.left) / box.width, y: (drawn.top - box.top) / box.height, width: drawn.width / box.width, height: drawn.height / box.height }];
  }, target.phrase);

  return {
    kind: "textHighlight",
    id: target.id,
    page: target.page,
    semantic: target.semantic,
    quote: target.phrase,
    rects,
    createdAt: "2026-11-02T10:00:00.000Z",
    updatedAt: "2026-11-02T10:00:00.000Z",
  };
}

/** Every target's highlight, by document, measured off the drawn pages. */
export async function measuredHighlights(page: Page): Promise<Fixture["annotations"]> {
  await openSample(page);
  const found: Record<string, Annotation[]> = {};

  for (const row of [LECTURE, PAPER]) {
    await openLecture(page, row.title);
    for (const target of TARGETS.filter((candidate) => candidate.directory === row.directory)) {
      found[row.directory] = [...(found[row.directory] ?? []), await measure(page, target)];
    }
  }

  return found;
}
