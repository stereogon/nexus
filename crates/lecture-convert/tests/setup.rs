//! The converter's one-click download, against a real disk image and no network (2026-12-27).
//!
//! Each test builds a small `.dmg` with the Mac's own `hdiutil`, holding a stand-in
//! `LibreOffice.app`, and serves it to the real `curl` from a `file://` address. So the
//! download, the published checksum, the attach, the copy and the detach are all the real
//! ones; only the 302 MB file and the internet are not. The signature check has its own file,
//! `genuine.rs`.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

#[path = "support/disk_image.rs"]
mod disk_image;
#[path = "support/setup_folder.rs"]
mod setup_folder;

use std::fs;
use std::sync::atomic::AtomicBool;

use lecture_convert::{ConverterSetup, SetupOutcome};

use disk_image::Image;
use setup_folder::{base, home, left_in, part};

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
fn a_download_that_is_not_the_published_file_is_thrown_away_and_nothing_installed() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let wrong = image.served_from(&base.path().join("served"), &"0".repeat(64));
    let addresses = [wrong.as_str()];

    let error = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap_err();

    assert_eq!(error.code(), "ERR_CONVERTER_DOWNLOAD_DAMAGED");
    assert!(!setup.is_installed());
    assert!(
        !part(&base).exists(),
        "a wrong file is not kept to resume from"
    );
}

#[test]
fn a_file_that_does_not_match_is_followed_by_the_next_address() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let wrong = image.served_from(&base.path().join("served"), &"0".repeat(64));
    let addresses = [wrong.as_str(), image.address.as_str()];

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
fn an_address_with_no_published_checksum_is_passed_over() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let served = image.served_from(&base.path().join("served"), &image.sha256);
    fs::remove_file(base.path().join("served/LibreOffice.dmg.sha256")).unwrap();
    let addresses = [served.as_str()];

    let error = setup
        .install(
            &image.release(&addresses),
            &mut |_| {},
            &AtomicBool::new(false),
        )
        .unwrap_err();

    assert_eq!(
        error.code(),
        "ERR_CONVERTER_UNREACHABLE",
        "a file nothing vouches for is not fetched, let alone installed"
    );
    assert!(!setup.is_installed());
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
    // The checksum is published but the image is not, so installing proves the file
    // already there was used.
    let only_checksum = image.only_checksum_in(&base.path().join("served"));
    let addresses = [only_checksum.as_str()];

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
fn a_download_longer_than_the_file_is_started_again() {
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
fn a_download_left_from_a_file_since_reissued_is_started_again() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    fs::create_dir_all(home(&base)).unwrap();
    // The start of a different file: carrying on from it ends in something that matches
    // nothing, as when the publisher re-issued the build part-way through.
    let length = fs::metadata(&image.dmg).unwrap().len();
    fs::write(
        part(&base),
        vec![0x5a; usize::try_from(length / 2).unwrap()],
    )
    .unwrap();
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
