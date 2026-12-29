//! Disk images for the converter's setup tests (2026-12-27): a stand-in `LibreOffice.app`
//! in a real `.dmg`, made with the Mac's own `hdiutil`, its SHA-256 published beside it as
//! The Document Foundation publishes theirs, and the release that describes it.
//!
//! The stand-in is signed ad hoc, by `codesign -s -`, so the real `codesign` check runs on
//! it. An ad-hoc signature has no certificate, so the tests' requirement names the stand-in's
//! identifier where Nexus's names the Foundation's team: the check is the same one, asked a
//! question a test can answer.

// Shared by `setup.rs` and `genuine.rs`, each its own crate using only part of this, so
// `dead_code` is allowed here as in `lecture-fs/tests/support/mod.rs`: every item is used
// by at least one of them.
#![allow(dead_code)]

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;

use lecture_convert::ConverterRelease;
use sha2::{Digest, Sha256};

/// What the stand-in app is signed as, and so what the tests' release requires.
const STAND_IN: &str = "org.nexus.stand-in";
const STAND_IN_REQUIREMENT: &str = "identifier \"org.nexus.stand-in\"";

/// A disk image to install from, and the release that describes it.
pub(crate) struct Image {
    pub(crate) dmg: PathBuf,
    pub(crate) address: String,
    pub(crate) bytes: u64,
    pub(crate) sha256: String,
}

/// Serialises `hdiutil create`, and keeps each image made once per run.
///
/// Found while writing these: on macOS 27, `hdiutil create` run several at once — as
/// parallel tests do — leaves some of its images attached by `diskimages-helper` after it has
/// returned, while one at a time it never did. Nexus itself never creates an image, so the
/// cure is here: one of each kind, made in turn, in Cargo's scratch folder for tests, and
/// copied by every test that wants one.
static MADE: Mutex<Vec<(&'static str, PathBuf)>> = Mutex::new(Vec::new());

impl Image {
    /// A `.dmg` whose root holds a signed `LibreOffice.app` with an `soffice` inside.
    pub(crate) fn new() -> Self {
        Self::of("with-app", |volume| {
            let app = stand_in_app(volume);
            let signed = Command::new("/usr/bin/codesign")
                .args(["--sign", "-", "--force", "--"])
                .arg(&app)
                .status()
                .unwrap();
            assert!(signed.success(), "codesign could not sign the stand-in");
        })
    }

    /// The same app, never signed.
    pub(crate) fn unsigned() -> Self {
        Self::of("unsigned-app", |volume| {
            stand_in_app(volume);
        })
    }

    /// A `.dmg` with no app in it at all.
    pub(crate) fn without_app() -> Self {
        Self::of("without-app", |volume| {
            fs::write(volume.join("readme.txt"), b"no app here").unwrap();
        })
    }

    fn of(kind: &'static str, fill: impl FnOnce(&Path)) -> Self {
        let mut made = MADE.lock().unwrap();
        let held = made
            .iter()
            .find(|(held, _)| *held == kind)
            .map(|(_, dmg)| dmg.clone());
        let dmg = if let Some(dmg) = held {
            dmg
        } else {
            // One fixed folder per kind, emptied first, so runs do not pile up.
            let dir = Path::new(env!("CARGO_TARGET_TMPDIR"))
                .join("converter-setup")
                .join(kind);
            let volume = dir.join("volume");
            if dir.exists() {
                fs::remove_dir_all(&dir).unwrap();
            }
            fs::create_dir_all(&volume).unwrap();
            fill(&volume);
            let dmg = dir.join("LibreOffice.dmg");
            let created = Command::new("/usr/bin/hdiutil")
                .args([
                    "create", "-quiet", "-format", "UDZO", "-volname", "Stand-in",
                ])
                .arg("-srcfolder")
                .arg(&volume)
                .arg(&dmg)
                .status()
                .unwrap();
            assert!(created.success(), "hdiutil could not make the test image");
            publish_checksum(
                &dmg,
                &format!("{:x}", Sha256::digest(fs::read(&dmg).unwrap())),
            );
            made.push((kind, dmg.clone()));
            dmg
        };
        drop(made);

        let bytes = fs::read(&dmg).unwrap();
        Self {
            address: format!("file://{}", dmg.display()),
            bytes: u64::try_from(bytes.len()).unwrap(),
            sha256: format!("{:x}", Sha256::digest(&bytes)),
            dmg,
        }
    }

    pub(crate) fn release<'a>(&'a self, addresses: &'a [&'a str]) -> ConverterRelease<'a> {
        ConverterRelease {
            version: "0.0-test",
            addresses,
            bytes: self.bytes,
            signer: STAND_IN_REQUIREMENT,
        }
    }

    /// This image served from `folder`, with `checksum` published beside it.
    pub(crate) fn served_from(&self, folder: &Path, checksum: &str) -> String {
        let dmg = folder.join("LibreOffice.dmg");
        fs::create_dir_all(folder).unwrap();
        fs::copy(&self.dmg, &dmg).unwrap();
        publish_checksum(&dmg, checksum);
        format!("file://{}", dmg.display())
    }

    /// An address in `folder` with this image's checksum published and no image at all.
    pub(crate) fn only_checksum_in(&self, folder: &Path) -> String {
        let dmg = folder.join("LibreOffice.dmg");
        fs::create_dir_all(folder).unwrap();
        publish_checksum(&dmg, &self.sha256);
        format!("file://{}", dmg.display())
    }
}

/// Writes `checksum` beside `dmg` as `shasum -a 256` does.
fn publish_checksum(dmg: &Path, checksum: &str) {
    let name = dmg.file_name().unwrap().to_string_lossy();
    fs::write(
        format!("{}.sha256", dmg.display()),
        format!("{checksum}  {name}\n"),
    )
    .unwrap();
}

/// A bundle `codesign` accepts as an app: an `Info.plist` naming `soffice` and [`STAND_IN`].
fn stand_in_app(volume: &Path) -> PathBuf {
    let app = volume.join("LibreOffice.app");
    let macos = app.join("Contents/MacOS");
    fs::create_dir_all(&macos).unwrap();
    fs::write(macos.join("soffice"), b"#!/bin/sh\nexit 0\n").unwrap();
    fs::write(
        app.join("Contents/Info.plist"),
        format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
             <!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \
             \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n\
             <plist version=\"1.0\"><dict>\
             <key>CFBundleExecutable</key><string>soffice</string>\
             <key>CFBundleIdentifier</key><string>{STAND_IN}</string>\
             <key>CFBundlePackageType</key><string>APPL</string>\
             </dict></plist>\n"
        ),
    )
    .unwrap();
    app
}
