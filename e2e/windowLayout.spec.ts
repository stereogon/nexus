/**
 * The window's layout, Classic or Islands (2026-11-14, the canvas's Layouts row), or Native
 * (2026-12-17, the canvas's Native rows): chosen in Settings, drawn at once, and the one this
 * device chose is the one it opens in.
 */
import { expect, test, type Page } from "@playwright/test";

import { READING, standardFixture } from "./fixture";
import { openLecture, openNexus } from "./nexus";

const layout = (page: Page) => page.getByRole("dialog", { name: "Settings" }).getByRole("radiogroup", { name: "Layout" });
const radius = (page: Page, selector: string) => page.locator(selector).evaluate((element) => getComputedStyle(element).borderTopLeftRadius);
const background = (page: Page, selector: string) => page.locator(selector).evaluate((element) => getComputedStyle(element).backgroundColor);

test("choosing Islands draws each pane as a rounded island on one base, and Classic undoes it", async ({ page }) => {
  await openNexus(page);
  await openLecture(page, READING.title);

  expect(await radius(page, ".viewer")).toBe("0px");

  await page.getByRole("button", { name: "Settings" }).click();
  await layout(page).getByRole("radio", { name: /Islands/u }).click();

  await expect(page.locator("html")).toHaveAttribute("data-layout", "islands");
  await expect(layout(page).getByRole("radio", { name: /Islands/u })).toHaveAttribute("aria-checked", "true");
  for (const pane of [".sidebar", ".viewer", ".notes-pane"]) {
    expect(await radius(page, pane)).toBe("10px");
  }
  // The base shows between the islands, and is not the panes' own colour.
  const base = await background(page, ".app");

  expect(base).not.toBe(await background(page, ".sidebar"));
  expect(await background(page, ".window-bar")).toBe("rgba(0, 0, 0, 0)");
  const sidebar = await page.locator(".sidebar").boundingBox();
  const viewer = await page.locator(".viewer").boundingBox();

  expect((viewer?.x ?? 0) - ((sidebar?.x ?? 0) + (sidebar?.width ?? 0))).toBeGreaterThanOrEqual(6);

  await layout(page).getByRole("radio", { name: /Classic/u }).click();
  await expect(page.locator("html")).toHaveAttribute("data-layout", "classic");
  expect(await radius(page, ".viewer")).toBe("0px");
});

test("the window opens in the layout this device last chose, the hidden sidebar's rail an island too", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "islands" });
  await openLecture(page, READING.title);

  await expect(page.locator("html")).toHaveAttribute("data-layout", "islands");
  expect(await radius(page, ".viewer")).toBe("10px");

  await page.getByRole("button", { name: "Hide sidebar" }).click();
  expect(await radius(page, ".sidebar-rail")).toBe("10px");
  // Off the window's edge, on the base, as the other islands are.
  expect((await page.locator(".sidebar-rail").boundingBox())?.x ?? 0).toBeGreaterThanOrEqual(6);
});

test("the error panel opens as an island too, apart from the pane beside it", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "islands" });
  await openLecture(page, READING.title);
  await page.keyboard.press("Meta+0");

  const panel = page.locator(".side-panel");

  await expect(panel).toBeVisible();
  expect(await radius(page, ".side-panel")).toBe("10px");
  // The base shows in the gap between it and the notes.
  const notes = await page.locator(".notes-pane").boundingBox();
  const own = await panel.boundingBox();

  expect((own?.x ?? 0) - ((notes?.x ?? 0) + (notes?.width ?? 0))).toBeGreaterThanOrEqual(6);
});

test("choosing Native floats the sidebar into the bar, draws glass, and uses the Mac's faces", async ({ page }) => {
  await openNexus(page);
  await openLecture(page, READING.title);

  await page.getByRole("button", { name: "Settings" }).click();
  await layout(page).getByRole("radio", { name: /Native/u }).click();
  await page.keyboard.press("Escape");

  await expect(page.locator("html")).toHaveAttribute("data-layout", "native");
  expect(await radius(page, ".sidebar")).toBe("16px");
  expect(await radius(page, ".notes-pane")).toBe("14px");
  // The sidebar rises into the bar, inset from the window's top and left edges.
  const sidebar = await page.locator(".sidebar").boundingBox();
  const bar = await page.locator(".window-bar").boundingBox();

  // 4px from the top, not the canvas's 8 (2026-12-18): the window's buttons sit where
  // `trafficLightPosition` puts them in the 40px bar, and the toggle level with them only
  // fits inside the sidebar's corner with the sidebar this high. 8px from the side.
  expect(sidebar?.y ?? 0).toBe(4);
  expect(sidebar?.x ?? 0).toBe(8);
  expect(sidebar?.y ?? 0).toBeLessThan((bar?.y ?? 0) + (bar?.height ?? 0));
  // The bar's toggle stays clickable over the sidebar beneath it.
  await page.getByRole("button", { name: "Hide sidebar" }).click();
  await expect(page.locator(".sidebar")).toHaveCount(0);
  await page.getByRole("button", { name: "Show sidebar" }).click();
  // The page controls are glass: blurred, and rounded to a capsule.
  const glass = await page
    .locator(".page-controls")
    .evaluate((element) => {
      const style = getComputedStyle(element);

      return style.getPropertyValue("-webkit-backdrop-filter") || style.getPropertyValue("backdrop-filter");
    });

  expect(glass).toContain("blur");
  // The window is see-through, so macOS's material behind it shows.
  await expect(page.locator("body")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  // The pages scroll up under the document's glass header rather than stopping below it.
  const header = await page.locator(".viewer-bar").boundingBox();
  const pages = await page.locator(".viewer-bed").boundingBox();

  expect(pages?.y ?? Infinity).toBeLessThan((header?.y ?? 0) + (header?.height ?? 0));
  // The interface in San Francisco, not Plex.
  const face = await page.locator("body").evaluate((element) => getComputedStyle(element).fontFamily);

  expect(face).toContain("-apple-system");
  expect(face).not.toContain("Plex");
});
