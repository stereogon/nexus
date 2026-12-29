/**
 * What opens over the Native window (2026-12-18). The user: "there are so many elements
 * remaining like the setting panel, the diagnostics panel, you have to apply the style to
 * them as well". Looking at each found two layering faults besides the look.
 */
import { expect, type Locator, type Page, test } from "@playwright/test";

import { OTHER, READING, standardFixture } from "./fixture";
import { openLecture, openNexus, startOfEmptyNotes } from "./nexus";

const LAUNCH = { code: "LAUNCHES_A_PROGRAM", severity: "notable", explanation: "It asks to run a program. Nexus never runs one." } as const;
const notes = (page: Page) => page.getByRole("complementary", { name: "Notes" });

async function openWithNotice(page: Page): Promise<void> {
  await openNexus(page, { ...standardFixture(), layout: "native", risks: { [READING.directory]: [LAUNCH], [OTHER.directory]: [LAUNCH] } });
  await openLecture(page, READING.title);
  await expect(page.getByText(/Nexus does not do/u)).toBeVisible();
}

/** Whether `surface` is what is drawn near its top edge and at its centre: a dialog half
    under the header was covered at the top and clear at the middle. */
async function onTop(surface: Locator): Promise<boolean> {
  return surface.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width / 2;

    return [box.top + 6, box.top + box.height / 2].every((y) => {
      const hit = document.elementFromPoint(x, y);

      return hit !== null && element.contains(hit);
    });
  });
}

/** A computed colour as 0-255 channels, read back through a canvas so any notation compares. */
async function channels(page: Page, colour: string): Promise<number[]> {
  return page.evaluate((css) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");

    if (context === null) {
      throw new Error("No 2D canvas.");
    }
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);

    return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }, colour);
}

test("the table dialog the notes open is drawn over the document's header and notice", async ({ page }) => {
  await openWithNotice(page);
  await startOfEmptyNotes(notes(page)).click();
  await notes(page).getByRole("button", { name: "Add a line below" }).click();
  await page.getByRole("menu", { name: "Turn into" }).getByRole("menuitem", { name: "Table" }).click();

  expect(await onTop(page.getByRole("dialog", { name: "New table" }))).toBe(true);
});

test("the page tone menu opens over the notice, not under it", async ({ page }) => {
  await openWithNotice(page);
  await page.getByRole("button", { name: "Page tone" }).click();

  expect(await onTop(page.getByRole("menu", { name: "Page tone" }))).toBe(true);
});

test("Settings, the errors panel and a menu are the theme's own colour, and the panel has no ring", async ({ page }) => {
  await openWithNotice(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("radio", { name: /Midnight/u }).click();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "dark");

  const surface = await channels(
    page,
    await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--surface").trim()),
  );
  const near = async (target: Locator) => {
    const own = await channels(page, await target.evaluate((element) => getComputedStyle(element).backgroundColor));

    own.forEach((channel, index) => {
      expect(Math.abs(channel - (surface[index] ?? -99))).toBeLessThanOrEqual(3);
    });
  };

  await near(page.locator(".settings-box"));
  await page.keyboard.press("Escape");

  await page.keyboard.press("Meta+0");
  const panel = page.getByRole("complementary", { name: "Errors" });

  await expect(panel).toBeFocused();
  await expect(panel).toHaveCSS("outline-style", "none");
  await near(panel);
  await page.getByRole("button", { name: "Close the error panel" }).click();

  await startOfEmptyNotes(notes(page)).click();
  await notes(page).getByRole("button", { name: "Add a line below" }).click();
  await near(page.getByRole("menu", { name: "Turn into" }));
});
