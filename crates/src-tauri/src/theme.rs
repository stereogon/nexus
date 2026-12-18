//! Reading and recording which theme this device uses, which font, which tone documents'
//! pages are drawn in (both 2026-11-14), and whether a document's toolbar is shown
//! (2026-12-18).
//!
//! Two commands, matching `remember_vault` / `last_vault`: the store is per-device state
//! outside the vault (§3), and the window asks for it on launch and writes it back when
//! the person changes it.

use std::str::FromStr;

use lecture_core::Theme;
use lecture_fs::font::{self, Font};
use lecture_fs::page_tone::{self, PageTone};
use lecture_fs::toolbar::{self, Toolbar};
use lecture_fs::{logging, theme};

/// The theme this device is set to, as the name the UI uses.
///
/// Infallible: every way of failing to read a preference has the same answer, which is to
/// follow the system. See `lecture_fs::theme::recall`.
#[tauri::command]
#[must_use]
pub fn last_theme() -> String {
    theme::recall_for_this_device().name().to_owned()
}

/// Records the chosen theme.
///
/// Infallible for the same reason `remember_vault` is: the theme has already been applied
/// in the window, so failing to write the preference costs the choice on the *next*
/// launch, and interrupting someone to say so would be out of all proportion. The failure
/// is logged by code.
#[tauri::command]
pub fn remember_theme(name: &str) {
    match Theme::from_str(name) {
        Ok(chosen) => {
            if let Err(error) = theme::remember_for_this_device(chosen) {
                logging::failure("record the theme preference", &error);
            }
        }
        Err(error) => logging::failure("understand the chosen theme", &error),
    }
}

/// The font this device last chose: the theme's own, Readable or Mono.
#[tauri::command]
#[must_use]
pub fn last_font() -> Font {
    font::recall_for_this_device()
}

/// Records the chosen font, infallible as [`remember_theme`] is and for the same reason.
#[tauri::command]
pub fn remember_font(font: Font) {
    if let Err(error) = font::remember_for_this_device(font) {
        logging::failure("record the font", &error);
    }
}

/// The tone this device draws documents' pages in: as printed, sepia, dusk or night.
#[tauri::command]
#[must_use]
pub fn last_page_tone() -> PageTone {
    page_tone::recall_for_this_device()
}

/// Records the page tone, infallible as [`remember_theme`] is and for the same reason.
#[tauri::command]
pub fn remember_page_tone(tone: PageTone) {
    if let Err(error) = page_tone::remember_for_this_device(tone) {
        logging::failure("record the page tone", &error);
    }
}

/// Whether this device shows a document's toolbar.
#[tauri::command]
#[must_use]
pub fn last_toolbar() -> Toolbar {
    toolbar::recall_for_this_device()
}

/// Records whether the toolbar is shown, infallible as [`remember_theme`] is and for the same
/// reason.
#[tauri::command]
pub fn remember_toolbar(state: Toolbar) {
    if let Err(error) = toolbar::remember_for_this_device(state) {
        logging::failure("record whether the toolbar is shown", &error);
    }
}
