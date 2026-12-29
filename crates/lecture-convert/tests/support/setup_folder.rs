//! The converter's folder in the setup tests: where the download goes, standing in for
//! Application Support, and what is left there afterwards.

// Shared by `setup.rs` and `genuine.rs`, each its own crate using only part of this, so
// `dead_code` is allowed here as in `lecture-fs/tests/support/mod.rs`: every item is used
// by at least one of them.
#![allow(dead_code)]

use std::fs;
use std::path::{Path, PathBuf};

use tempfile::TempDir;

/// Where the download goes, standing in for Application Support.
pub(crate) fn base() -> TempDir {
    TempDir::new().unwrap()
}

pub(crate) fn home(base: &TempDir) -> PathBuf {
    base.path().join("LibreOffice")
}

pub(crate) fn part(base: &TempDir) -> PathBuf {
    home(base).join("LibreOffice-0.0-test.dmg.part")
}

/// Everything left in the converter's folder, by name.
pub(crate) fn left_in(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    names.sort();
    names
}
