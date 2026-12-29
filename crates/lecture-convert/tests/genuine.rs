//! The converter is installed only if it is signed as the release requires (2026-12-29).
//!
//! The real `codesign` against a stand-in app signed ad hoc: what is refused is refused by
//! the same check that, in Nexus, asks for The Document Foundation's Developer ID and Apple's
//! notarisation. The real requirement is run against the real app by the converter's
//! end-to-end check, not here, as no test can sign as the Foundation.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

#[path = "support/disk_image.rs"]
mod disk_image;
#[path = "support/setup_folder.rs"]
mod setup_folder;

use std::sync::atomic::AtomicBool;

use lecture_convert::{ConverterRelease, ConverterSetup};

use disk_image::Image;
use setup_folder::{base, home, left_in};

#[test]
fn an_unsigned_app_is_refused_and_nothing_is_kept() {
    let image = Image::unsigned();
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

    assert_eq!(error.code(), "ERR_CONVERTER_NOT_GENUINE");
    assert!(!setup.is_installed());
    assert!(
        left_in(&home(&base)).is_empty(),
        "the copy, the mount and the download are all gone: refused again is all a retry \
         of the same file could get"
    );
}

#[test]
fn an_app_signed_as_something_else_is_refused() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let addresses = [image.address.as_str()];
    let someone_else = ConverterRelease {
        signer: "identifier \"org.libreoffice.script\"",
        ..image.release(&addresses)
    };

    let error = setup
        .install(&someone_else, &mut |_| {}, &AtomicBool::new(false))
        .unwrap_err();

    assert_eq!(error.code(), "ERR_CONVERTER_NOT_GENUINE");
    assert!(!setup.is_installed());
}

#[test]
fn the_app_nexus_installs_still_meets_its_signature() {
    let image = Image::new();
    let base = base();
    let setup = ConverterSetup::new(base.path());
    let addresses = [image.address.as_str()];
    let release = image.release(&addresses);

    setup
        .install(&release, &mut |_| {}, &AtomicBool::new(false))
        .unwrap();

    // The copy made with `ditto` keeps its seal; a plain copy that dropped it would not.
    let verified = std::process::Command::new("/usr/bin/codesign")
        .args(["--verify", "--deep", "--strict"])
        .arg(format!("-R={}", release.signer))
        .arg("--")
        .arg(home(&base).join("LibreOffice.app"))
        .status()
        .unwrap();
    assert!(verified.success());
}
