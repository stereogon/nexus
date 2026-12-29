/**
 * Tags in the editor (2026-12-18). Reported: only one tag could be added, since the comma was
 * trimmed away as it was typed, and Enter, to finish a tag, saved and closed the panel.
 */
import { expect, test, type Page } from "@playwright/test";

import { READING } from "./fixture";
import { openNexus, showFolderOf } from "./nexus";

const panel = (page: Page) => page.getByRole("complementary", { name: "Edit document" });

async function edit(page: Page): Promise<void> {
  await showFolderOf(page, READING.title);
  await page.getByRole("button", { name: `Edit ${READING.title}` }).click();
  await expect(panel(page)).toBeVisible();
}

test("several tags are typed with commas and Enter, the panel stays, and they are saved", async ({ page }) => {
  await openNexus(page);
  await edit(page);

  const entry = panel(page).getByLabel("Tags", { exact: true });

  await entry.click();
  await page.keyboard.type("exam, consensus");
  await page.keyboard.press("Enter");
  await page.keyboard.type("raft");
  await page.keyboard.press("Enter");

  // Still open: Enter finished a tag rather than saving.
  await expect(panel(page)).toBeVisible();
  for (const tag of ["exam", "consensus", "raft"]) {
    await expect(panel(page).getByRole("button", { name: `Remove the tag ${tag}` })).toBeVisible();
  }

  await panel(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(panel(page)).toHaveCount(0);

  await edit(page);
  for (const tag of ["exam", "consensus", "raft"]) {
    await expect(panel(page).getByRole("button", { name: `Remove the tag ${tag}` })).toBeVisible();
  }
});
