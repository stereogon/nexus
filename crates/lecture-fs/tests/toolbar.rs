//! The document-toolbar preference, round-tripped through real files.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::fs;

use lecture_fs::toolbar::{TOOLBAR_FILE_NAME, Toolbar, recall, remember};
use tempfile::TempDir;

#[test]
fn a_recorded_state_comes_back() {
    let dir = TempDir::new().unwrap();
    let base = dir.path().join("Application Support").join("Nexus");

    remember(&base, Toolbar::Hidden).unwrap();
    assert_eq!(recall(&base), Toolbar::Hidden);

    remember(&base, Toolbar::Shown).unwrap();
    assert_eq!(recall(&base), Toolbar::Shown);
}

#[test]
fn nothing_recorded_or_unreadable_means_shown() {
    // Shown is the way back: a damaged file must never leave the tools out of reach.
    let dir = TempDir::new().unwrap();

    assert_eq!(recall(dir.path()), Toolbar::Shown);
    assert_eq!(recall(&dir.path().join("never-created")), Toolbar::Shown);

    fs::write(dir.path().join(TOOLBAR_FILE_NAME), "folded\n").unwrap();
    assert_eq!(recall(dir.path()), Toolbar::Shown);
}

#[test]
fn the_stored_word_is_what_the_window_sends() {
    assert_eq!(
        serde_json::to_string(&Toolbar::Hidden).unwrap(),
        "\"hidden\""
    );
    assert_eq!(
        serde_json::from_str::<Toolbar>("\"shown\"").unwrap(),
        Toolbar::Shown
    );
    assert!(serde_json::from_str::<Toolbar>("\"folded\"").is_err());
}
