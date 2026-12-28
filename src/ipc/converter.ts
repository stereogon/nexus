/**
 * The document converter (2026-12-27): whether this Mac has one, fetching Nexus's own in one
 * click, and converting what waited for it. The decisions are Rust's
 * (`crates/src-tauri/src/converter.rs`); this validates what comes back, as everything crossing
 * the boundary is (§4).
 */
import { Channel, invoke } from "@tauri-apps/api/core";
import * as z from "zod";

const ConverterStatusSchema = z.object({
  installed: z.boolean(),
  version: z.string(),
  downloadBytes: z.number().int().nonnegative(),
});

const SetupOutcomeSchema = z.enum(["installed", "cancelled"]);

const ConvertedSchema = z.object({
  converted: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
});

export type ConverterStatus = z.infer<typeof ConverterStatusSchema>;
export type SetupOutcome = z.infer<typeof SetupOutcomeSchema>;
export type Converted = z.infer<typeof ConvertedSchema>;

/** Whether a converter is here, and what downloading one would be. */
export async function converterStatus(): Promise<ConverterStatus> {
  return ConverterStatusSchema.parse(await invoke("converter_status"));
}

/**
 * Downloads and installs the converter, calling `onProgress` with the bytes received so far.
 * Resolves when it is installed or was cancelled; rejects with a `CommandError` otherwise.
 */
export async function installConverter(onProgress: (bytes: number) => void): Promise<SetupOutcome> {
  const progress = new Channel<unknown>();
  progress.onmessage = (message) => {
    const bytes = z.number().nonnegative().safeParse(message);

    // A message that is not a byte count is not progress; the bar keeps what it had.
    if (bytes.success) {
      onProgress(bytes.data);
    }
  };

  return SetupOutcomeSchema.parse(await invoke("install_converter", { progress }));
}

/** Stops a running download; what has arrived is kept for next time. */
export async function cancelConverterInstall(): Promise<void> {
  await invoke("cancel_converter_install");
}

/** Converts every document in the vault that was waiting for a converter. */
export async function convertWaiting(vault: string): Promise<Converted> {
  return ConvertedSchema.parse(await invoke("convert_waiting", { vault }));
}
