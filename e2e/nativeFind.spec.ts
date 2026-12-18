/**
 * Find in the document under Native (2026-12-18). The user, of Classic's dark strip across the
 * viewer with a boxed field in it: "search in document looks bad". It is a glass capsule now.
 */
import { expect, test } from "@playwright/test";

import { READING, standardFixture } from "./fixture";
import { openLecture, openNexus } from "./nexus";

test("in Native, find is a small capsule floating under the toolbar, not a strip across the viewer", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  await page.getByRole("button", { name: "Find in document" }).click();

  const bar = page.getByRole("search", { name: "Find in document" });
  const field = bar.getByRole("searchbox", { name: "Find in document" });

  await expect(field).toBeFocused();
  await expect(bar).toHaveCSS("position", "absolute");
  await expect(bar).toHaveCSS("border-radius", "17px");
  // The field has no box of its own inside the capsule.
  await expect(field).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(field).toHaveCSS("border-top-width", "0px");

  const viewer = await page.locator(".viewer").boundingBox();
  const box = await bar.boundingBox();

  // A capsule its contents' width, where Classic's strip spans the viewer.
  expect(box && box.width < 420).toBe(true);
  // At the right, under the bar's controls.
  expect(box && viewer && Math.abs(viewer.x + viewer.width - 16 - (box.x + box.width)) < 1).toBe(true);

  await field.fill("page");
  await expect(bar.locator(".find-count")).toHaveText(/1 of \d+/u);
});
