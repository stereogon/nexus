/**
 * A document's toolbar (2026-12-18). The user: "instead of text, lets use icons, so the
 * buttons can be made smaller like a toolbar in adobe acrobat, which maybe we can toggle on
 * or off".
 */
import { expect, test } from "@playwright/test";

import { READING, standardFixture } from "./fixture";
import { openLecture, openNexus } from "./nexus";

test("in Native the tools are icons, named by their words, in a compact capsule", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);

  for (const name of ["Select", "Box", "Scroll", "Page"]) {
    const button = page.locator(".viewer-bar").getByRole("button", { name, exact: true });

    await expect(button.locator(".seg-icon svg")).toBeVisible();
    await expect(button.locator(".seg-label")).toBeHidden();
    expect((await button.boundingBox())?.height).toBe(24);
  }
});

test("Classic keeps the words", async ({ page }) => {
  await openNexus(page);
  await openLecture(page, READING.title);

  const select = page.locator(".viewer-bar").getByRole("button", { name: "Select", exact: true });

  await expect(select.locator(".seg-label")).toBeVisible();
  await expect(select.locator(".seg-icon")).toBeHidden();
});

test("⌥⌘T hides the tools and brings them back, and Settings says which and does the same", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  const bar = page.locator(".viewer-bar");

  await page.keyboard.press("Meta+Alt+KeyT");
  await expect(bar.getByRole("group", { name: "Tool" })).toBeHidden();
  await expect(bar.getByRole("button", { name: "Find in document" })).toBeHidden();
  // The document's name and Close stay.
  await expect(page.locator(".viewer-name")).toBeVisible();
  await expect(bar.getByRole("button", { name: "Close document" })).toBeVisible();

  await page.getByRole("button", { name: "Settings" }).click();
  const toggle = page.getByRole("switch", { name: /Toolbar over documents/u });

  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(bar.getByRole("group", { name: "Tool" })).toBeVisible();

  await page.keyboard.press("Meta+Alt+KeyT");
  await expect(bar.getByRole("group", { name: "Tool" })).toBeHidden();
});
