//! Exactly which `LibreOffice` Nexus downloads, and how it knows the copy is genuine.
//!
//! # A version, not a set of bytes (amended 2026-12-29)
//!
//! This first pinned the file by size and SHA-256 (2026-12-27). On 2026-12-28 The Document
//! Foundation re-issued the 26.8.4 disk image in place, at both of its addresses and under
//! the same names, and every download was refused as damaged. A publisher may re-issue a
//! build; a byte pin cannot survive that, and here it broke within a day.
//!
//! So two checks stand where the pin stood, each with its own job:
//!
//! - **The download arrived whole.** Each address has its SHA-256 published beside it, at the
//!   same address with `.sha256` added, and read from the Foundation's own server with
//!   redirects refused, so a mirror never vouches for its own file.
//! - **It is the Foundation's app.** Before the copied app is moved into place, it must meet
//!   [`ConverterRelease::signer`]: signed with the Foundation's Developer ID and notarised
//!   by Apple, checked by the Mac's own `codesign` across every file in the bundle. That is
//!   the trust, and it is the same check Gatekeeper makes of a copy installed by hand.
//!
//! Two addresses for the one version. The download server sends each request to a nearby
//! mirror while a version is current; once superseded, the version moves to the archive,
//! which keeps it, its `.sha256` included. Both served the same file on 2026-12-28.

/// A converter download: where it comes from, and what it must be.
#[derive(Debug, Clone, Copy)]
pub struct ConverterRelease<'a> {
    /// The version, for the person and for the download's file name.
    pub version: &'a str,
    /// Where it can be fetched, tried in this order. Each has its SHA-256 published at the
    /// same address with `.sha256` added.
    pub addresses: &'a [&'a str],
    /// About how large it is, for the offer and the progress bar. Not a check: a re-issued
    /// build may differ by a little.
    pub bytes: u64,
    /// The code requirement the app must meet to be installed, in Apple's code-requirement
    /// language.
    pub signer: &'a str,
}

/// `LibreOffice` 26.8.4 for Apple silicon, the version Nexus installs.
pub const LIBREOFFICE: ConverterRelease<'static> = ConverterRelease {
    version: "26.8.4",
    addresses: &[
        "https://download.documentfoundation.org/libreoffice/stable/26.8.4/mac/aarch64/LibreOffice_26.8.4_MacOS_aarch64.dmg",
        "https://downloadarchive.documentfoundation.org/libreoffice/old/26.8.4.1/mac/aarch64/LibreOffice_26.8.4.1_MacOS_aarch64.dmg",
    ],
    bytes: 301_958_954,
    // The Document Foundation's Developer ID team, read from the signature of the image
    // served on 2026-12-28 and of the copy in /Applications; both say 7P5S3ZLCN7.
    signer: "anchor apple generic and certificate leaf[subject.OU] = \"7P5S3ZLCN7\" and notarized",
};
