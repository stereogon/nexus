/**
 * What opens inside the Native layout (2026-12-17, the canvas's Native rows): the empty
 * pane's drawing, the Details panel floating rather than squeezing the panes, and ⌘P's
 * chosen row in the accent. The frame itself is `windowLayout.spec.ts`.
 */
import { expect, test } from "@playwright/test";

import { READING, standardFixture } from "./fixture";
import { openLecture, openNexus } from "./nexus";

test("the empty pane shows the page-and-note drawing in Native, and the ghost elsewhere", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });

  await expect(page.locator(".desk-drawing")).toBeVisible();
  await expect(page.locator(".pixel-ghost")).toBeHidden();
});

test("the ghost stays in Classic, with no drawing", async ({ page }) => {
  await openNexus(page);

  await expect(page.locator(".pixel-ghost")).toBeVisible();
  await expect(page.locator(".desk-drawing")).toBeHidden();
});

test("Details floats over the notes in Native rather than narrowing them", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  const before = await page.locator(".notes-pane").boundingBox();

  await page.getByRole("button", { name: `Edit ${READING.title}` }).click({ force: true });
  await expect(page.locator(".side-panel")).toBeVisible();
  const after = await page.locator(".notes-pane").boundingBox();

  expect(after?.width).toBe(before?.width);
  await expect(page.locator(".side-panel")).toHaveCSS("position", "absolute");
});

test("⌘P's chosen row is filled with the accent in Native", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  await page.keyboard.press("Meta+p");
  await page.keyboard.type("process");

  const chosen = page.locator('.search-result[aria-selected="true"]');
  const accent = await page.evaluate(() => {
    const probe = document.createElement("span");

    probe.style.color = "var(--accent)";
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;

    probe.remove();

    return colour;
  });

  await expect(chosen).toHaveCSS("background-color", accent);
});
