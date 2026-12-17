/**
 * The theme this device is set to.
 *
 * Per-device state (§3), so it lives beside the last-opened vault in Application Support
 * rather than in the vault or in browser storage — a laptop set to Neon and a tablet left
 * on the system theme are not a conflict anyone should have to reconcile.
 */
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import * as z from "zod";

import { THEME_NAMES, type ThemeName } from "../ui/themes";

/** The sixteen choices, matching `Theme` in `lecture-core`. */
export const ThemeSchema = z.enum(THEME_NAMES);

/**
 * The recorded theme, or `system`.
 *
 * Never throws for a stored value nobody can parse: Rust already answers `system` for
 * that, and this validates anyway because §4 says every payload crossing IPC is validated
 * before use, however trustworthy its source looks.
 */
export async function lastTheme(): Promise<ThemeName> {
  const parsed = ThemeSchema.safeParse(await invoke("last_theme"));

  return parsed.success ? parsed.data : "system";
}

/** Records the chosen theme. Failing to record it costs the next launch, nothing more. */
export async function rememberTheme(theme: ThemeName): Promise<void> {
  await invoke("remember_theme", { name: theme });
}

/**
 * Sets the window's own appearance to the theme's scheme (2026-12-17). macOS draws its
 * materials, the Native layout's sidebar among them, light or dark by the window's
 * appearance, not by the page's colours; a dark theme on a Mac in light mode would sit its
 * light text on light glass. Failing to set it costs only that, as recording does.
 */
export async function matchWindowAppearance(scheme: "light" | "dark"): Promise<void> {
  await getCurrentWindow().setTheme(scheme);
}
