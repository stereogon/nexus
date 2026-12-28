//! The converter's one-click download, against a real disk image and no network (2026-12-27).
//!
//! Each test builds a small `.dmg` with the Mac's own `hdiutil`, holding a stand-in
//! `LibreOffice.app`, and serves it to the real `curl` from a `file://` address. So the
//! download, the checksum, the attach, the copy and the detach are all the real ones; only
//! the 287 MB file and the internet are not.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

#[path = "support/disk_image.rs"]
mod disk_image;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;

use lecture_convert::{ConverterRelease, ConverterSetup, SetupOutcome};
use tempfile::TempDir;

use disk_image::Image;

/// Where the download goes, standing in for Application Support.
fn base() -> TempDir {
    TempDir::new().unwrap()
}

fn home(base: &TempDir) -> PathBuf {
    base.path().join("LibreOffice")
}

fn part(base: &TempDir) -> PathBuf {
    home(base).join("LibreOffice-0.0-test.dmg.part")
}

/// Everything left in the converter's folder, by name.
fn left_in(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    names.sort();
    names
}

const NOWHERE: &str = "file:///nonexistent/nexus-test/LibreOffice.dmg";

#[test]
fn it_installs_from_the_next_address_when_the_first_does_not_answer() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let addresses = [NOWHERE, image.address.as_str()];
    let mut seen = Vec::new();

    let outcome = setup
        .install(
            &image.release(&addresses),
            &mut |bytes| seen.push(bytes),
            &AtomicBool::new(false),
        )
        .unwrap();

    assert_eq!(outcome, SetupOutcome::Installed);
    assert!(setup.is_installed());
    assert!(setup.soffice().starts_with(home(&base)));
    assert_eq!(seen.last(), Some(&image.bytes), "the bar ends full");
    assert_eq!(
        left_in(&home(&base)),
        ["LibreOffice.app"],
        "the download, the mount and the staging copy are all tidied away"
    );
}

#[test]
fn a_download_that_is_not_the_pinned_file_is_thrown_away_and_nothing_installed() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let addresses = [image.address.as_str()];
    let wrong = ConverterRelease {
        sha256: "0000000000000000000000000000000000000000000000000000000000000000",
        ..image.release(&addresses)
    };

    let error = setup
        .install(&wrong, &mut |_| {}, &AtomicBool::new(false))
        .unwrap_err();

    assert_eq!(error.code(), "ERR_CONVERTER_DOWNLOAD_DAMAGED");
    assert!(!setup.is_installed());
    assert!(
        !part(&base).exists(),
        "a wrong file is not kept to resume from"
    );
}

#[test]
fn no_address_answering_says_so_and_installs_nothing() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let addresses = [NOWHERE];

    let error = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap_err();

    assert_eq!(error.code(), "ERR_CONVERTER_UNREACHABLE");
    assert!(!setup.is_installed());
}

#[test]
fn a_cancelled_download_installs_nothing_and_says_it_was_cancelled() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let addresses = [image.address.as_str()];

    let outcome = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(true),
        )
        .unwrap();

    assert_eq!(outcome, SetupOutcome::Cancelled);
    assert!(!setup.is_installed());
}

#[test]
fn a_half_finished_download_carries_on_from_where_it_stopped() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let whole = fs::read(&image.dmg).unwrap();
    fs::create_dir_all(home(&base)).unwrap();
    fs::write(part(&base), whole.get(..whole.len() / 2).unwrap()).unwrap();
    let addresses = [image.address.as_str()];

    let outcome = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap();

    assert_eq!(outcome, SetupOutcome::Installed);
    assert!(setup.is_installed());
}

#[test]
fn a_finished_download_is_installed_without_fetching_again() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    fs::create_dir_all(home(&base)).unwrap();
    fs::copy(&image.dmg, part(&base)).unwrap();
    // No address can answer, so installing proves the file already there was used.
    let addresses = [NOWHERE];

    let outcome = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap();

    assert_eq!(outcome, SetupOutcome::Installed);
}

#[test]
fn a_download_longer_than_the_release_is_started_again() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    fs::create_dir_all(home(&base)).unwrap();
    let mut overlong = fs::read(&image.dmg).unwrap();
    overlong.extend_from_slice(b"more than the release has");
    fs::write(part(&base), overlong).unwrap();
    let addresses = [image.address.as_str()];

    let outcome = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap();

    assert_eq!(outcome, SetupOutcome::Installed);
}

#[test]
fn a_copy_that_cannot_run_is_replaced() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let broken = home(&base).join("LibreOffice.app/Contents");
    fs::create_dir_all(&broken).unwrap();
    fs::write(broken.join("left-over"), b"from a copy cut short").unwrap();
    assert!(!setup.is_installed());
    let addresses = [image.address.as_str()];

    setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap();

    assert!(setup.is_installed());
    assert!(!broken.join("left-over").exists());
    assert_eq!(left_in(&home(&base)), ["LibreOffice.app"]);
}

#[test]
fn an_image_without_the_app_is_refused_and_detached() {
    let image = Image::without_app();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let addresses = [image.address.as_str()];

    let error = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap_err();

    assert_eq!(error.code(), "ERR_CONVERTER_UNPACKABLE");
    assert!(!setup.is_installed());
    assert_eq!(
        left_in(&home(&base)),
        ["LibreOffice-0.0-test.dmg.part"],
        "the image is detached and its mount folder removed; the checked download is kept"
    );
}
