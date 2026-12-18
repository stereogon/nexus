/**
 * Shows or hides a document's toolbar, in Settings (2026-12-18): the same choice ⌥⌘T makes,
 * here so it can be found, and found again to bring the tools back.
 */
import { toggleToolbar, useToolbar } from "./toolbar";

export function ToolbarSwitch() {
  const shown = useToolbar() === "shown";

  return (
    <button aria-checked={shown} className="settings-row" onClick={toggleToolbar} role="switch" type="button">
      <span className="settings-row-label">Toolbar over documents</span>
      <span className="settings-count">{shown ? "Shown" : "Hidden"}</span>
      <span className="settings-keys">⌥⌘T</span>
    </button>
  );
}
