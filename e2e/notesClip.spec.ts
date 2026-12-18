/**
 * The paper clip on the notes (2026-12-18). The user: "lets add a small clip like thing on
 * top of the notes section ... it will look very creative and nice".
 */
import { expect, test } from "@playwright/test";

import { READING, standardFixture } from "./fixture";
import { openLecture, openNexus } from "./nexus";

test("in Native a clip in the accent stands over the notes' top edge, uncut", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), layout: "native" });
  await openLecture(page, READING.title);
  const notes = page.locator(".notes-pane");

  const clip = await notes.evaluate((pane) => {
    const after = getComputedStyle(pane, "::after");

    return { content: after.content, top: Number.parseFloat(after.top), overflow: getComputedStyle(pane).overflow };
  });

  expect(clip.content).not.toBe("none");
  // Its top half above the edge, and the pane does not cut it off.
  expect(clip.top).toBeLessThan(0);
  expect(clip.overflow).toBe("visible");
});

test("the other layouts have no clip", async ({ page }) => {
  await openNexus(page);
  await openLecture(page, READING.title);

  expect(await page.locator(".notes-pane").evaluate((pane) => getComputedStyle(pane, "::after").content)).toBe("none");
});
