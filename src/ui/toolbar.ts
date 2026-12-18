/**
 * Whether a document's toolbar is shown (2026-12-18, at the user's request, like Acrobat's):
 * toggled with ⌥⌘T or in Settings, remembered on this device.
 *
 * A module-level store read with `useSyncExternalStore`, as the page tone's is, for the same
 * reason: Settings and the document's bar are far apart in the tree. Written onto the
 * document as `data-toolbar`, which `toolbar.css` keys on.
 */
import { useEffect, useSyncExternalStore } from "react";

import { lastToolbar, rememberToolbar, type ToolbarState } from "../ipc/toolbar";

let state: ToolbarState = "shown";
// Set once the person chooses, so the recorded state arriving late cannot undo the choice.
let chosen = false;
const listeners = new Set<() => void>();

function apply(next: ToolbarState): void {
  state = next;
  document.documentElement.setAttribute("data-toolbar", next);

  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function current(): ToolbarState {
  return state;
}

/** Whether the toolbar is shown now, kept current. */
export function useToolbar(): ToolbarState {
  return useSyncExternalStore(subscribe, current);
}

/** Shows or hides the toolbar at once and records it in the background. */
export function chooseToolbar(next: ToolbarState): void {
  chosen = true;
  apply(next);
  void rememberToolbar(next);
}

/** Hides a shown toolbar and shows a hidden one. */
export function toggleToolbar(): void {
  chooseToolbar(state === "shown" ? "hidden" : "shown");
}

/** Applies the state this device last chose, unless one has been chosen since launch. */
export async function loadToolbar(): Promise<void> {
  const recorded = await lastToolbar();

  if (!chosen) {
    apply(recorded);
  }
}

/**
 * ⌥⌘T, the Mac's Show/Hide Toolbar. Matched on the key, not the character: with ⌥ held the
 * character typed is "†", not "t". Not taken from an editor that has already used the chord.
 */
export function useToolbarShortcut(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.metaKey || !event.altKey || event.ctrlKey || event.shiftKey || event.code !== "KeyT") {
        return;
      }

      if (event.defaultPrevented) {
        return;
      }

      event.preventDefault();
      toggleToolbar();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);
}
