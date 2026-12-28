//! Exactly which `LibreOffice` Nexus downloads (2026-12-27).
//!
//! One version, pinned by size and SHA-256, so what runs on someone's Mac is a file that was
//! looked at, not whatever a server happens to offer that day. The checksum is the whole of
//! the trust: a file that matches it is byte for byte the one The Document Foundation
//! published, and a file that does not is thrown away before anything opens it.
//!
//! Two addresses for the one file. The Foundation's download server sends each request to a
//! nearby mirror while a version is current; once it is superseded, the version moves to the
//! archive server, which keeps it indefinitely. Both were checked on 2026-12-27 to serve the
//! same bytes, and the archive's own `.sha256` file agrees with the pin.
//!
//! Updating the pin is a deliberate act: a new version, its size and checksum read from the
//! Foundation's `.mirrorlist` page, and the archive address checked to serve the same file.

/// A converter download: where it comes from and what it must be.
#[derive(Debug, Clone, Copy)]
pub struct ConverterRelease<'a> {
    /// The version, for the person and for the download's file name.
    pub version: &'a str,
    /// Where it can be fetched, tried in this order.
    pub addresses: &'a [&'a str],
    /// Its exact size, which is also what the progress bar counts towards.
    pub bytes: u64,
    /// Its SHA-256, lowercase hex.
    pub sha256: &'a str,
}

/// `LibreOffice` 26.8.4 for Apple silicon, the release Nexus installs.
pub const LIBREOFFICE: ConverterRelease<'static> = ConverterRelease {
    version: "26.8.4",
    addresses: &[
        "https://download.documentfoundation.org/libreoffice/stable/26.8.4/mac/aarch64/LibreOffice_26.8.4_MacOS_aarch64.dmg",
        "https://downloadarchive.documentfoundation.org/libreoffice/old/26.8.4.1/mac/aarch64/LibreOffice_26.8.4.1_MacOS_aarch64.dmg",
    ],
    bytes: 300_784_028,
    sha256: "f12ba7fd6704a3c18b0db57aeccdb6b2e7f5dd324226450866ac2c5ceaf0c5ae",
};
