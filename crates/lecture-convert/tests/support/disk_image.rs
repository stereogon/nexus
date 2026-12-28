//! Disk images for the converter's setup tests (2026-12-27): a stand-in `LibreOffice.app`
//! in a real `.dmg`, made with the Mac's own `hdiutil`, and the release that pins it.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;

use lecture_convert::ConverterRelease;
use sha2::{Digest, Sha256};

/// A disk image to install from, and the release that pins it.
pub(crate) struct Image {
    pub(crate) dmg: PathBuf,
    pub(crate) address: String,
    pub(crate) bytes: u64,
    sha256: String,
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
    /// A `.dmg` whose root holds `LibreOffice.app` with an `soffice` inside.
    pub(crate) fn new() -> Self {
        Self::of("with-app", |volume| {
            let macos = volume.join("LibreOffice.app/Contents/MacOS");
            fs::create_dir_all(&macos).unwrap();
            fs::write(macos.join("soffice"), b"#!/bin/sh\nexit 0\n").unwrap();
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
            sha256: &self.sha256,
        }
    }
}
