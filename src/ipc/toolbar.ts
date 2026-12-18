/**
 * Whether this device shows a document's toolbar (2026-12-18): the tools and view controls
 * over a document, which can be hidden for an uncluttered page.
 *
 * Per-device state (§3), kept beside the theme in Application Support, as the page tone is.
 */
import { invoke } from "@tauri-apps/api/core";
import * as z from "zod";

/** The two states, named as `lecture_fs::toolbar::Toolbar` names them. */
export const TOOLBAR_STATES = ["shown", "hidden"] as const;

export type ToolbarState = (typeof TOOLBAR_STATES)[number];

const ToolbarSchema = z.enum(TOOLBAR_STATES);

/** Whether the toolbar was last shown on this device; shown if anything is amiss. */
export async function lastToolbar(): Promise<ToolbarState> {
  const parsed = ToolbarSchema.safeParse(await invoke("last_toolbar"));

  return parsed.success ? parsed.data : "shown";
}

/** Records the choice. Failing to record it costs the next launch, nothing more. */
export async function rememberToolbar(state: ToolbarState): Promise<void> {
  await invoke("remember_toolbar", { state });
}
