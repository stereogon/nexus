/**
 * Note templates (2026-12-29). The user: "can we add note templates section in nexus, like
 * reading log template, and other types of templates", designed first on the canvas "Nexus —
 * Note templates" and then built.
 *
 * A note made from a template, from the + menu and ⌥⌘N; empty notes beside a document
 * started from one of the three offered; ⌘Z taking a template out again; the person's own
 * templates listed and saved. Where those files go is Rust's, and tested there.
 */
import { expect, type Page, test } from "@playwright/test";

import { READING, standardFixture } from "./fixture";
import { openLecture, openNexus, saved, showFolderOf } from "./nexus";

const picker = (page: Page, name: string) => page.getByRole("dialog", { name });
const offer = (page: Page) => page.getByRole("complementary", { name: "Start from a template" });

test("the + menu makes a note from a template, named, and typing starts where it says", async ({ page }) => {
  await openNexus(page);

  await page.getByRole("button", { name: "New note, folder or import" }).click();
  await page.getByRole("menuitem", { name: /Note from template/u }).click();

  const dialog = picker(page, "New note from a template");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /^Study/u }).click();
  await dialog.getByRole("option", { name: /Lecture notes \(Cornell\)/u }).click();
  // Drawn as the note will look, not as its Markdown (2027-01-02): the heading is a heading,
  // the tip a callout, and no mark is shown.
  const preview = dialog.getByRole("region", { name: "Preview" });
  await expect(preview.locator(".md-h2", { hasText: "Cues and questions" })).toBeVisible();
  await expect(preview.locator(".md-callout-head")).toBeVisible();
  await expect(preview).not.toContainText("## ");
  await expect(preview).not.toContainText("[!TIP]");
  await dialog.getByLabel("Name").fill("Consensus and Raft");
  await dialog.getByRole("button", { name: "Make note" }).click();

  await expect(dialog).toBeHidden();
  await page.keyboard.type("Leaders are elected by majority");
  await expect
    .poll(async () => saved(page, "consensus-and-raft"))
    .toContain("## Notes\n- Leaders are elected by majority\n\n> [!TIP]");
  await expect.poll(async () => saved(page, "consensus-and-raft")).not.toContain("{{cursor}}");
});

test("⌥⌘N opens the picker, Enter makes a journal named for the day, Escape closes it", async ({ page }) => {
  await openNexus(page);
  // The keys go to the window, so wait for what hears them; a click would wait by itself.
  await expect(page.getByRole("button", { name: "New note, folder or import" })).toBeVisible();

  await page.keyboard.press("Alt+Meta+KeyN");
  const dialog = picker(page, "New note from a template");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.keyboard.press("Alt+Meta+KeyN");
  await page.keyboard.type("journal");
  await page.keyboard.press("Enter");

  const today = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date());
  await expect(page.getByRole("button", { name: new RegExp(today, "u") }).first()).toBeVisible();
});

test("empty notes beside a document offer three templates, and one starts them; ⌘Z takes it out", async ({ page }) => {
  await openNexus(page);
  await openLecture(page, READING.title);

  await expect(offer(page)).toContainText("Or start from a template");
  // Under the placeholder's text, never over it (the first version sat on top of it).
  const hint = await page.locator(".cm-placeholder").boundingBox();
  const offered = await offer(page).boundingBox();
  expect(hint !== null && offered !== null && offered.y >= hint.y + hint.height).toBe(true);
  await expect(offer(page).getByRole("button")).toHaveText([
    "Paper summary",
    "Document review",
    "Book notes",
    "All templates…",
  ]);

  await offer(page).getByRole("button", { name: "Paper summary" }).click();
  await expect(offer(page)).toBeHidden();
  await page.keyboard.type("Raft is easier to follow than Paxos");
  await expect.poll(async () => saved(page)).toContain("**In one sentence:** Raft is easier to follow than Paxos");

  // The typing, then the template, each its own step back.
  await page.keyboard.press("Meta+KeyZ");
  await page.keyboard.press("Meta+KeyZ");
  await expect.poll(async () => (await saved(page)).trim()).toBe("");
  await expect(offer(page)).toBeVisible();
});

test("a deck's empty notes offer the study templates first", async ({ page }) => {
  const standard = standardFixture();
  await openNexus(page, {
    ...standard,
    lectures: standard.lectures.map((lecture) => (lecture.directory === READING.directory ? { ...lecture, from: "slides" } : lecture)),
  });
  await openLecture(page, READING.title);

  await expect(offer(page).getByRole("button").first()).toHaveText("Lecture notes (Cornell)");
});

test("notes with anything in them are offered nothing", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), notes: { [READING.directory]: "Already started.\n" } });
  await openLecture(page, READING.title);

  await expect(page.getByText("Already started.")).toBeVisible();
  await expect(offer(page)).toHaveCount(0);
});

test("/template puts a template into notes already written, under them, and ⌘Z takes it out", async ({ page }) => {
  // The user had looked for it as /template (2027-01-02); it was offered only in empty notes.
  await openNexus(page, { ...standardFixture(), notes: { [READING.directory]: "Already started.\n" } });
  await openLecture(page, READING.title);

  await page.getByText("Already started.").click();
  await page.keyboard.press("Meta+ArrowRight");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/template");
  await page.keyboard.press("Enter");

  const dialog = picker(page, "Insert a template");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /^Study/u }).click();
  await dialog.getByRole("option", { name: /Lecture notes \(Cornell\)/u }).click();
  await dialog.getByRole("button", { name: "Use template" }).click();
  await expect(dialog).toBeHidden();

  await page.keyboard.type("Leaders are elected by majority");
  await expect.poll(async () => saved(page)).toMatch(/^Already started\.\n\n## Notes\n- Leaders are elected by majority\n/u);
  await expect.poll(async () => saved(page)).not.toContain("/template");

  await page.keyboard.press("Meta+KeyZ");
  await page.keyboard.press("Meta+KeyZ");
  await expect.poll(async () => saved(page)).not.toContain("## Notes");
  await expect.poll(async () => saved(page)).toContain("Already started.");
});

test("your own templates are listed under Yours, and All templates… uses one here", async ({ page }) => {
  await openNexus(page, { ...standardFixture(), templates: { "Lab write-up": "## Aim\n{{cursor}}\n\n## Method\n" } });
  await openLecture(page, READING.title);

  await offer(page).getByRole("button", { name: "All templates…" }).click();
  const dialog = picker(page, "Start these notes from a template");
  await dialog.getByRole("button", { name: /^Yours/u }).click();
  await expect(dialog.getByRole("option")).toHaveCount(1);
  await dialog.getByRole("button", { name: "Show templates in Finder" }).click();
  await expect.poll(async () => page.evaluate(() => window.__NEXUS_E2E_TEMPLATES__?.shownInFinder() ?? 0)).toBe(1);
  await dialog.getByRole("button", { name: "Use template" }).click();

  await page.keyboard.type("Measure the latency");
  await expect.poll(async () => saved(page)).toBe("## Aim\nMeasure the latency\n\n## Method\n");
});

test("an item's notes can be saved as a template, without what belongs to that item", async ({ page }) => {
  const notes = "## Findings\n> 📌 **[Page 2](cite://abc)**\n- Something to keep\n";
  await openNexus(page, { ...standardFixture(), notes: { [READING.directory]: notes } });
  await showFolderOf(page, READING.title);

  await page.getByRole("button", { name: `Edit ${READING.title}` }).click();
  await page.getByRole("button", { name: "Save notes as a template" }).click();

  await expect(page.getByRole("status").filter({ hasText: `Saved "${READING.title}" as a template.` })).toBeVisible();
  const kept = await page.evaluate((name) => window.__NEXUS_E2E_TEMPLATES__?.saved(name) ?? null, READING.title);
  expect(kept).toBe("## Findings\n- Something to keep\n");
});

