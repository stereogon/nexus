//! Whether this device shows a document's toolbar (2026-12-18, at the user's request): the
//! tools and view controls in the bar over a document, which can be hidden for an
//! uncluttered page, as Acrobat's can. Shown unless hidden.
//!
//! `toolbar.txt` in `~/Library/Application Support/Nexus/`, beside the theme and the page
//! tone (§3, per-device state outside the vault).

use std::fmt;
use std::path::Path;

use lecture_core::CoreError;
use serde::{Deserialize, Serialize};

use crate::device_word;

/// Names whether the toolbar is shown on launch.
pub const TOOLBAR_FILE_NAME: &str = "toolbar.txt";

/// Whether a document's toolbar is shown, as the window names it.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Toolbar {
    /// The tools and view controls are in the bar.
    #[default]
    Shown,
    /// Only the document's name and Close are; the tools are a shortcut away.
    Hidden,
}

impl Toolbar {
    /// The stored word, which is also what the window sends.
    #[must_use]
    pub fn word(self) -> &'static str {
        match self {
            Self::Shown => "shown",
            Self::Hidden => "hidden",
        }
    }

    /// The state `word` names, or `None` if it names none.
    #[must_use]
    pub fn from_word(word: &str) -> Option<Self> {
        [Self::Shown, Self::Hidden]
            .into_iter()
            .find(|state| state.word() == word)
    }
}

impl fmt::Display for Toolbar {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(self.word())
    }
}

/// Records `state` for this device, under `base`.
///
/// # Errors
///
/// Returns [`CoreError::Io`] if `base` cannot be created or the write fails.
pub fn remember(base: &Path, state: Toolbar) -> Result<(), CoreError> {
    device_word::remember(base, TOOLBAR_FILE_NAME, state.word())
}

/// Whether this device shows the toolbar; shown if nothing says otherwise.
///
/// Infallible: nothing recorded, a file that will not read and a hand-edited one all mean
/// the toolbar is shown, so it can never be lost without a way back.
#[must_use]
pub fn recall(base: &Path) -> Toolbar {
    device_word::recall(base, TOOLBAR_FILE_NAME)
        .and_then(|word| Toolbar::from_word(&word))
        .unwrap_or_default()
}

/// Records `state` in the real Application Support directory.
///
/// # Errors
///
/// As [`remember`], plus [`CoreError::HomeDirectoryUnavailable`] if `HOME` is unset.
pub fn remember_for_this_device(state: Toolbar) -> Result<(), CoreError> {
    remember(&device_word::this_device()?, state)
}

/// Whether this device shows the toolbar, from the real Application Support directory.
#[must_use]
pub fn recall_for_this_device() -> Toolbar {
    device_word::this_device().map_or_else(|_| Toolbar::default(), |base| recall(&base))
}
