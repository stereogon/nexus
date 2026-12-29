/**
 * The person's own note templates (2026-12-29), kept by Rust in
 * `~/Library/Application Support/Nexus/Templates/` and shared by every vault
 * (`crates/src-tauri/src/templates.rs`). Validated here, as everything crossing the boundary
 * is (§4): the folder is the person's, and a file in it can hold anything.
 */
import { invoke } from "@tauri-apps/api/core";
import * as z from "zod";

import type { Template } from "../templates/catalogue";

const OwnTemplateSchema = z.object({ name: z.string().min(1), body: z.string() });

/** The person's templates, by name, as templates the picker can show. */
export async function ownTemplates(): Promise<readonly Template[]> {
  const own = z.array(OwnTemplateSchema).parse(await invoke("own_templates"));

  return own.map(({ name, body }) => ({ id: `own:${name}`, name, kind: null, description: "", body }));
}

/** Saves `body` as a template called `name`; resolves to the name it was saved as. */
export async function saveTemplate(name: string, body: string): Promise<string> {
  return z.string().min(1).parse(await invoke("save_template", { name, body }));
}

/** Opens the templates folder in Finder. */
export async function showTemplates(): Promise<void> {
  await invoke("show_templates");
}
