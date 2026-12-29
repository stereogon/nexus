//! Whether a download is the file its publisher says it is (2026-12-29).
//!
//! The publisher's SHA-256 is read from beside the file, and the download is hashed with
//! `sha2` to compare. Its own module so the download's loop reads as a loop.

use std::fs::File;
use std::io;
use std::path::Path;
use std::process::{Command, Stdio};

use lecture_core::CoreError;
use sha2::{Digest, Sha256};

use crate::download::io_error;

/// How long the published checksum, about a hundred bytes, may take to arrive.
const CHECKSUM_TIMEOUT_SECONDS: &str = "30";

/// The SHA-256 published for the file at `address`, lowercase, if it can be read.
///
/// Read with redirects refused, so it comes from the publisher's own server and never from a
/// mirror vouching for its own file. Small and quick, so it is not cancellable; `curl` gives
/// up on it after [`CHECKSUM_TIMEOUT_SECONDS`].
pub(crate) fn published_checksum(address: &str) -> Option<String> {
    let output = Command::new("/usr/bin/curl")
        .args(["--fail", "--silent", "--max-redirs", "0"])
        .args([
            "--max-time",
            CHECKSUM_TIMEOUT_SECONDS,
            "--max-filesize",
            "4096",
        ])
        .arg("--")
        .arg(format!("{address}.sha256"))
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }

    // `<64 hex digits>  <file name>`, as `shasum` writes it.
    let text = String::from_utf8(output.stdout).ok()?;
    let digest = text.split_whitespace().next()?;
    (digest.len() == 64 && digest.bytes().all(|byte| byte.is_ascii_hexdigit()))
        .then(|| digest.to_ascii_lowercase())
}

/// Whether the file at `path` has the SHA-256 `expected`; no file there does not.
pub(crate) fn matches(path: &Path, expected: &str) -> Result<bool, CoreError> {
    let as_io = |source| io_error("check the download", path, source);
    let mut file = match File::open(path) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(false),
        opened => opened.map_err(as_io)?,
    };
    let mut hasher = Sha256::new();
    io::copy(&mut file, &mut hasher).map_err(as_io)?;

    Ok(format!("{:x}", hasher.finalize()) == expected)
}
