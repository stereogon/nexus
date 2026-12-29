/**
 * What opens inside the Native layout (2026-12-17, the canvas's Native rows): the empty
 * pane's drawing, the Details panel floating rather than squeezing the panes, and ⌘P's
 * chosen row in the accent. The frame itself is `windowLayout.spec.ts`.
 */
import { expect, test } from "@playwright/test";

import { READING, standardFixture } from "./fixture";
import { bed, openLecture, openNexus } from "./nexus";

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

test("Details is the canvas's centred sheet in Native, over the panes rather than narrowing them", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  const before = await page.locator(".notes-pane").boundingBox();

  await page.getByRole("button", { name: `Edit ${READING.title}` }).click({ force: true });
  await expect(page.locator(".side-panel")).toBeVisible();
  const after = await page.locator(".notes-pane").boundingBox();

  expect(after?.width).toBe(before?.width);
  // The canvas's sheet (the user's choice, 2026-12-18): centred on the window, 500px wide.
  await expect(page.locator(".side-panel")).toHaveCSS("position", "fixed");
  const sheet = await page.locator(".side-panel").boundingBox();
  const window = page.viewportSize();

  expect(sheet?.width).toBe(500);
  expect(Math.abs((sheet?.x ?? 0) + (sheet?.width ?? 0) / 2 - (window?.width ?? 0) / 2)).toBeLessThan(1);
  // Delete… on the buttons' row, at its left.
  const remove = await page.getByRole("button", { name: /^Delete this/u }).boundingBox();
  const save = await page.getByRole("button", { name: "Save", exact: true }).boundingBox();

  expect(Math.abs((remove?.y ?? 0) - (save?.y ?? 0))).toBeLessThan(1);
  expect(remove?.x ?? 0).toBeLessThan((sheet?.x ?? 0) + 60);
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

test("in a narrow window the bar's buttons keep their round shape and the title gives way", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  const bar = page.locator(".viewer-bar");

  // The view's buttons sit together in one capsule, round, and Close stands apart.
  await expect(bar.locator(".bar-cluster button.chrome-icon")).toHaveCount(3);
  for (const button of await bar.locator(".bar-cluster button.chrome-icon").all()) {
    const box = await button.boundingBox();

    // 26, compact as Acrobat's toolbar is, by the user's choice (2026-12-18; it was 32).
    expect(box?.width).toBe(26);
    expect(box?.height).toBe(26);
  }
  const close = await bar.getByRole("button", { name: "Close document" }).boundingBox();

  expect(close?.width).toBe(30);
  expect(close?.height).toBe(30);
  // The title is cut short rather than the controls.
  await expect(page.locator(".viewer-name")).toHaveCSS("text-overflow", "ellipsis");
});

// Anything with a `backdrop-filter` becomes the containing block of its `position: fixed`
// descendants, so a menu opened from inside a glass capsule was placed against the capsule
// and clipped out of sight (2026-12-17). The glass is drawn on a pseudo-element instead.
test("the bars' menus open where they can be used: the page tone menu and the note's pages", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);

  await page.getByRole("button", { name: "Page tone" }).click();
  const tones = page.getByRole("menu", { name: "Page tone" });

  await expect(tones).toBeVisible();
  await expect(tones.getByRole("menuitemradio").first()).toBeInViewport();
  await tones.getByRole("menuitemradio").nth(1).click();
  await expect(page.getByRole("button", { name: "Page tone" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: /Pages in this note|^Pages/u }).click();
  const pages = page.getByRole("dialog", { name: /^Pages in / });

  await expect(pages).toBeVisible();
  await expect(pages).toBeInViewport({ ratio: 1 });
});

// On glass the theme's faint greys and the accent-on-wash selection read too faintly, the
// user found (2026-12-17): in Native the sidebar's text steps up and the open item's name is
// the full text colour.
test("the sidebar's text is the full text colour in Native, the open item's name included", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  const text = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--text").trim());
  const resolved = await page.evaluate((colour) => {
    const probe = document.createElement("span");

    probe.style.color = colour;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;

    probe.remove();

    return value;
  }, text);

  await expect(page.locator('.lecture-row[data-open="true"] button.open')).toHaveCSS("color", resolved);
});

// The canvas lays the pages on the window itself; a solid bed in the middle of the glass
// read as a slab (the user, 2026-12-17).
test("the document lies on the window's glass in Native, with no card of its own", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);

  await expect(page.locator(".viewer")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator(".viewer-bed")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator(".viewer")).toHaveCSS("box-shadow", "none");
});

// The user, 2026-12-17: the toggle was "not at the right place", and the sidebar "jumps"
// between a full-height panel and a shorter rail. The canvas puts the toggle at the right
// end of the sidebar's top row; hidden, the rail keeps the sidebar's top.
test("in Native the sidebar's toggle is on its top row, and hiding it keeps its top", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);

  const sidebar = await page.locator(".sidebar").boundingBox();
  const hide = await page.getByRole("button", { name: "Hide sidebar" }).boundingBox();

  if (sidebar === null || hide === null) {
    throw new Error("The sidebar or its toggle is not laid out.");
  }

  // Inside the sidebar, at its right end, in its top 44px.
  expect(sidebar.x + sidebar.width - (hide.x + hide.width)).toBeGreaterThanOrEqual(4);
  expect(sidebar.x + sidebar.width - (hide.x + hide.width)).toBeLessThanOrEqual(12);
  expect(hide.y + hide.height).toBeLessThanOrEqual(sidebar.y + 44);

  await page.getByRole("button", { name: "Hide sidebar" }).click();
  const rail = await page.locator(".sidebar-rail").boundingBox();

  expect(rail?.y).toBe(sidebar.y);
  expect(rail?.height).toBe(sidebar.height);
});

// The user, 2026-12-18: the header's backdrop "should only appear when we scroll". At rest
// the header sits on nothing; scrolled, its glass fades in.
test("in Native the document's header shows its glass only once the pages are scrolled", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);

  const edge = () =>
    page.locator(".viewer-bar").evaluate((bar) => Number(getComputedStyle(bar, "::before").opacity));

  await expect.poll(edge).toBe(0);

  await bed(page).hover();
  await page.mouse.wheel(0, 300);
  await expect.poll(edge).toBe(1);

  await bed(page).evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect.poll(edge).toBe(0);
});

// The user, 2026-12-18: the sidebar's toggle, New, and the foot's buttons "just do not fit"
// -- Classic's square bordered hover and a solid accent square. The canvas draws plain
// round icons.
test("in Native the sidebar's buttons are plain round icons, as the canvas draws them", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);

  const hide = page.getByRole("button", { name: "Hide sidebar" });

  await hide.hover();
  await expect(hide).toHaveCSS("border-radius", "50%");
  await expect(hide).toHaveCSS("border-top-style", "none");

  const make = page.locator("button.new-button");

  await expect(make).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(make).toHaveCSS("border-radius", "50%");
  await expect(page.locator(".sidebar-foot button.settings-control")).toHaveCSS("border-radius", "50%");
});

// The user, 2026-12-18, of Details' stacked, boxed fields: it "doesn't look right". The
// canvas's sheet is one grouped list, label at the left and value at the right, unboxed.
test("in Native Details is a grouped list: each label beside its value, no box round it", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  await page.getByRole("button", { name: `Edit ${READING.title}` }).click({ force: true });

  const title = page.locator(".side-panel label.field").first();
  const label = await title.locator("span").boundingBox();
  const value = await title.locator("input").boundingBox();

  // Side by side on one row, the value to the right.
  expect(Math.abs((label?.y ?? 0) + (label?.height ?? 0) / 2 - ((value?.y ?? 0) + (value?.height ?? 0) / 2))).toBeLessThan(2);
  expect(value?.x ?? 0).toBeGreaterThan((label?.x ?? 0) + (label?.width ?? 0));
  await expect(title.locator("input")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(title.locator("input")).toHaveCSS("text-align", "right");
  // Cancel before Save, as the Mac orders a sheet's buttons.
  const cancel = await page.getByRole("button", { name: "Cancel" }).boundingBox();
  const save = await page.getByRole("button", { name: "Save", exact: true }).boundingBox();

  expect(cancel?.x ?? 0).toBeLessThan(save?.x ?? 0);
});

// The user, 2026-12-18: the toggle's circle was "outgrowing the sidebar panel".
test("in Native the sidebar's toggle sits wholly inside the sidebar", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  const sidebar = await page.locator(".sidebar").boundingBox();
  const hide = await page.getByRole("button", { name: "Hide sidebar" }).boundingBox();

  if (sidebar === null || hide === null) {
    throw new Error("The sidebar or its toggle is not laid out.");
  }

  expect(hide.y).toBeGreaterThanOrEqual(sidebar.y + 2);
  // Clear of the 16px corner: its right edge at least 10px in from the sidebar's.
  expect(sidebar.x + sidebar.width - (hide.x + hide.width)).toBeGreaterThanOrEqual(10);
});

/** A computed colour's alpha, as WebKit writes it: `rgba(r, g, b, a)` or `color(srgb r g b / a)`. */
function alphaOf(colour: string): number {
  const slash = /\/\s*([\d.]+)\)$/u.exec(colour);
  const fourth = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/u.exec(colour);
  const found = slash?.[1] ?? fourth?.[1];

  return found === undefined ? 1 : Number(found);
}

// The user, 2026-12-18: the notes' solid theme surface looked "very different from the
// app". In Native it is laid over the window's glass at part strength, as the sidebar is.
test("in Native the notes lie on the window's glass, nothing inside painting over it", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);

  const notes = page.locator(".notes-pane");

  // Part strength: the theme's surface mixed with nothing, so the glass shows through.
  const alpha = alphaOf(await notes.evaluate((pane) => getComputedStyle(pane).backgroundColor));

  expect(alpha).toBeGreaterThan(0);
  expect(alpha).toBeLessThan(1);
  await expect(notes.locator(".notes-bar")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(notes.locator(".cm-editor")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

// The user, 2026-12-18: "the highlight page also needs this", and in light themes too.
test("in Native the highlights page lies on the glass too, in a light theme as in a dark", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "light");
  await page.getByRole("button", { name: /Highlights|Library/u }).first().click();

  const library = page.locator(".panes > .pane.library");

  // Light materials are near-white: half strength, so the material still shows.
  const alpha = alphaOf(await library.evaluate((pane) => getComputedStyle(pane).backgroundColor));

  expect(alpha).toBeGreaterThan(0);
  expect(alpha).toBeLessThanOrEqual(0.5);
});
