//! Fetching the converter's disk image, with progress, cancelling and resuming (2026-12-27).
//!
//! # Through the Mac's own `curl`
//!
//! `/usr/bin/curl` is on every Mac, keeps its TLS current with the system, follows the
//! download server's redirect to a mirror, and resumes a broken download. An HTTP library
//! would be a new dependency and a TLS stack to ship and update, for a file fetched once.
//! The address is passed as an argument, never built into a command line, and a redirect
//! may only lead to `https`.
//!
//! # Progress is the file's length
//!
//! `curl` writes straight into the `.part` file, so how much has arrived is that file's
//! length, read a few times a second against the size the release pins. Parsing `curl`'s own
//! progress meter would tie the bar to a text format nobody promises.
//!
//! # A half download is kept
//!
//! Cancelling, a lost connection, or quitting leaves the `.part` file where it is, and the
//! next attempt carries on from its end. Only a file that is complete and wrong is deleted:
//! carrying on from that would only add to something already broken.

use std::fs::{self, File};
use std::io;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use lecture_core::{ConverterSetupFailure, CoreError};
use sha2::{Digest, Sha256};

use crate::release::ConverterRelease;

/// How often the progress is read while `curl` runs.
const PROGRESS_INTERVAL: Duration = Duration::from_millis(200);

/// `curl`'s exit code for a file it could not write, almost always a full disk.
const CURL_WRITE_ERROR: i32 = 23;

/// How a download ended, when it did not fail.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Fetched {
    /// The whole file is at the `.part` path and matches the release.
    Complete,
    /// The person stopped it; what had arrived is kept for next time.
    Cancelled,
}

/// Downloads `release` into `part`, reporting bytes received to `progress`.
///
/// Each address is tried in turn until one gives the whole file. A `part` that is already
/// complete is checked without downloading anything.
///
/// # Errors
///
/// [`ConverterSetupFailure::Unreachable`] when no address gave the file,
/// [`ConverterSetupFailure::NotSaved`] when it could not be written, and
/// [`ConverterSetupFailure::Damaged`] when the whole file arrived and is not the release.
pub(crate) fn fetch(
    release: &ConverterRelease<'_>,
    part: &Path,
    progress: &mut dyn FnMut(u64),
    cancel: &AtomicBool,
) -> Result<Fetched, CoreError> {
    if length_of(part) > release.bytes {
        remove(part)?;
    }

    for address in release.addresses {
        if length_of(part) < release.bytes {
            match run_curl(address, part, progress, cancel)? {
                Attempt::Cancelled => return Ok(Fetched::Cancelled),
                Attempt::Failed => continue,
                Attempt::Finished => {}
            }
        }

        progress(length_of(part));
        return if matches(part, release.sha256)? {
            Ok(Fetched::Complete)
        } else {
            remove(part)?;
            Err(CoreError::ConverterSetup(ConverterSetupFailure::Damaged))
        };
    }

    Err(CoreError::ConverterSetup(
        ConverterSetupFailure::Unreachable,
    ))
}

/// What one `curl` run came to.
enum Attempt {
    Finished,
    Failed,
    Cancelled,
}

/// Runs `curl` for one address, appending to `part`, until it ends or is cancelled.
fn run_curl(
    address: &str,
    part: &Path,
    progress: &mut dyn FnMut(u64),
    cancel: &AtomicBool,
) -> Result<Attempt, CoreError> {
    if cancel.load(Ordering::SeqCst) {
        return Ok(Attempt::Cancelled);
    }

    let mut child = Command::new("/usr/bin/curl")
        .args([
            "--fail",
            "--location",
            "--silent",
            "--proto-redir",
            "=https",
        ])
        // Abandon a connection that has all but stopped, rather than wait on it forever.
        .args(["--speed-limit", "1024", "--speed-time", "60"])
        .args(["--continue-at", "-", "--output"])
        .arg(part)
        .arg("--")
        .arg(address)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|source| io_error("start the download", part, source))?;

    loop {
        if cancel.load(Ordering::SeqCst) {
            // Not yet reaped, so a `curl` that has just exited by itself is still a process
            // that can be signalled, and this cannot fail on that account.
            child
                .kill()
                .map_err(|source| io_error("stop the download", part, source))?;
            reap(&mut child, part)?;
            return Ok(Attempt::Cancelled);
        }

        let waited = child
            .try_wait()
            .map_err(|source| io_error("follow the download", part, source))?;
        if let Some(status) = waited {
            return match status.code() {
                Some(0) => Ok(Attempt::Finished),
                Some(CURL_WRITE_ERROR) => {
                    Err(CoreError::ConverterSetup(ConverterSetupFailure::NotSaved))
                }
                _ => Ok(Attempt::Failed),
            };
        }

        progress(length_of(part));
        thread::sleep(PROGRESS_INTERVAL);
    }
}

/// Waits for a killed `curl` to exit, so it is not left as a zombie.
fn reap(child: &mut std::process::Child, part: &Path) -> Result<(), CoreError> {
    child
        .wait()
        .map(drop)
        .map_err(|source| io_error("stop the download", part, source))
}

/// Whether the file at `path` has the SHA-256 `expected`.
fn matches(path: &Path, expected: &str) -> Result<bool, CoreError> {
    let as_io = |source| io_error("check the download", path, source);
    let mut file = File::open(path).map_err(as_io)?;
    let mut hasher = Sha256::new();
    io::copy(&mut file, &mut hasher).map_err(as_io)?;

    Ok(format!("{:x}", hasher.finalize()) == expected)
}

/// How many bytes are at `path`; nothing there is none.
fn length_of(path: &Path) -> u64 {
    fs::metadata(path).map_or(0, |found| found.len())
}

/// Deletes the download at `path`, which is Nexus's own file and is being replaced.
fn remove(path: &Path) -> Result<(), CoreError> {
    match fs::remove_file(path) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => {
            Err(io_error("remove a damaged download", path, error))
        }
        _ => Ok(()),
    }
}

/// A file operation on the converter's own files that did not work.
pub(crate) fn io_error(operation: &'static str, path: &Path, source: io::Error) -> CoreError {
    CoreError::Io {
        operation,
        path: path.display().to_string(),
        source,
    }
}
