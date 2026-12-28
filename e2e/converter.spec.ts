/**
 * The converter in one click (2026-12-27). The user: "i don't want people to install it
 * separtely, it should come as part of our isntallation, and the istallation should be very
 * very simple, people should be able to get started quickly".
 *
 * A deck imported with no converter waits; the card offers the download, shows its progress,
 * and once it lands the deck converts and opens. The download and the conversion are Rust's
 * and tested there against a real disk image; this is the window's half.
 */
import { expect, type Page, test } from "@playwright/test";

import { READING, standardFixture, type Fixture } from "./fixture";
import { openLecture, openNexus } from "./nexus";

/** The standard vault, with the document a deck that arrived before any converter. */
function waitingFixture(converter: Fixture["converter"] = "missing"): Fixture {
  const standard = standardFixture();

  return {
    ...standard,
    converter,
    lectures: standard.lectures.map((lecture) =>
      lecture.directory === READING.directory ? { ...lecture, conversion: "queued", documentReady: false } : lecture,
    ),
  };
}

const card = (page: Page) => page.getByRole("status", { name: "Converter" });

test("a deck waiting for the converter downloads it in one click, converts, and opens", async ({ page }) => {
  await openNexus(page, waitingFixture());

  await expect(card(page)).toContainText("One document is waiting for the converter.");
  await card(page).getByRole("button", { name: "Download converter · 301 MB" }).click();

  await expect(card(page)).toContainText("Downloading the converter… 150 MB of 301 MB");
  await expect(card(page).getByRole("progressbar", { name: "Converter download" })).toBeVisible();

  await page.evaluate(() => {
    window.__NEXUS_E2E_CONVERTER__?.finish();
  });

  await expect(page.getByRole("status").filter({ hasText: "1 document is a PDF now." })).toBeVisible();
  await expect(card(page)).toBeHidden();
  await openLecture(page, READING.title);
});

test("cancelling the download puts the offer back, and nothing converts", async ({ page }) => {
  await openNexus(page, waitingFixture());

  await card(page).getByRole("button", { name: /Download converter/u }).click();
  await card(page).getByRole("button", { name: "Cancel" }).click();

  await expect(card(page).getByRole("button", { name: /Download converter/u })).toBeVisible();
  await expect(card(page)).toContainText("One document is waiting for the converter.");
});

test("with a converter already here, the card converts without downloading", async ({ page }) => {
  await openNexus(page, waitingFixture("installed"));

  await card(page).getByRole("button", { name: "Convert now" }).click();

  await expect(page.getByRole("status").filter({ hasText: "1 document is a PDF now." })).toBeVisible();
  await openLecture(page, READING.title);
});

test("not now puts the card away, and nothing waiting shows none", async ({ page }) => {
  await openNexus(page, waitingFixture());

  await card(page).getByRole("button", { name: "Not now" }).click();
  await expect(card(page)).toBeHidden();

  await openNexus(page, standardFixture());
  await expect(page.locator(".sidebar")).toBeVisible();
  await expect(card(page)).toBeHidden();
});
