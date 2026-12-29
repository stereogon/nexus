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
//! length, read a few times a second against the size the release gives. Parsing `curl`'s own
//! progress meter would tie the bar to a text format nobody promises.
//!
//! # A half download is kept
//!
//! Cancelling, a lost connection, or quitting leaves the `.part` file where it is, and the
//! next attempt carries on from its end. A file that is complete and wrong is deleted:
//! carrying on from that would only add to something already broken. So is one the server
//! will not carry on from, and the download starts again from nothing.
//!
//! # Checked against what the publisher says (amended 2026-12-29)
//!
//! A finished download is compared with the SHA-256 published beside it, not with one built
//! into Nexus, because the publisher re-issued this version in place within a day of its
//! being pinned. That says the file arrived whole; whether it is genuine is the signature's
//! question, asked of the app itself (see `release.rs`).

use std::fs;
use std::io;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use lecture_core::{ConverterSetupFailure, CoreError};

use crate::checksum::{matches, published_checksum};
use crate::release::ConverterRelease;

/// How often the progress is read while `curl` runs.
const PROGRESS_INTERVAL: Duration = Duration::from_millis(200);

/// `curl`'s exit code for a file it could not write, almost always a full disk.
const CURL_WRITE_ERROR: i32 = 23;

/// `curl`'s exit codes when a server answers with an error — over HTTP, a range past the
/// file's end is `416` — or a `file://` source cannot carry on from the offset asked for.
const CURL_HTTP_ERROR: i32 = 22;
const CURL_BAD_RESUME: i32 = 36;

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
/// Each address in turn: its published checksum is read first, and an address without one is
/// passed over, since a file nothing vouches for cannot be told from a broken one. A file at
/// `part` that already matches is used as it is.
///
/// # Errors
///
/// [`ConverterSetupFailure::Unreachable`] when no address gave the file,
/// [`ConverterSetupFailure::NotSaved`] when it could not be written, and
/// [`ConverterSetupFailure::Damaged`] when files arrived and none was the one published.
pub(crate) fn fetch(
    release: &ConverterRelease<'_>,
    part: &Path,
    progress: &mut dyn FnMut(u64),
    cancel: &AtomicBool,
) -> Result<Fetched, CoreError> {
    let mut damaged = false;
    for address in release.addresses {
        if cancel.load(Ordering::SeqCst) {
            return Ok(Fetched::Cancelled);
        }
        let Some(published) = published_checksum(address) else {
            continue;
        };
        match fetch_from(address, &published, part, progress, cancel)? {
            Attempt::Finished => return Ok(Fetched::Complete),
            Attempt::Cancelled => return Ok(Fetched::Cancelled),
            Attempt::Damaged => damaged = true,
            Attempt::Failed | Attempt::ResumeRefused => {}
        }
    }

    Err(CoreError::ConverterSetup(if damaged {
        ConverterSetupFailure::Damaged
    } else {
        ConverterSetupFailure::Unreachable
    }))
}

/// What one try at an address came to.
enum Attempt {
    /// The file at `part` is the published one.
    Finished,
    /// It broke off; what arrived is kept to carry on from.
    Failed,
    /// The server would not carry on from what is at `part`.
    ResumeRefused,
    /// The whole file arrived and is not the published one; it has been deleted.
    Damaged,
    Cancelled,
}

/// One address: the file already at `part` if it is the published one, otherwise a download
/// carrying on from it.
///
/// What is at `part` may be the start of a different file — one the publisher has since
/// re-issued — or longer than the file now is. Either way it cannot be finished, so a
/// download that carried on from something and did not end in the published file is
/// started once more from nothing.
fn fetch_from(
    address: &str,
    published: &str,
    part: &Path,
    progress: &mut dyn FnMut(u64),
    cancel: &AtomicBool,
) -> Result<Attempt, CoreError> {
    if matches(part, published)? {
        progress(length_of(part));
        return Ok(Attempt::Finished);
    }

    let carried_on = length_of(part) > 0;
    let attempt = download_checked(address, published, part, progress, cancel)?;
    if carried_on && matches!(attempt, Attempt::ResumeRefused | Attempt::Damaged) {
        remove(part)?;
        return download_checked(address, published, part, progress, cancel);
    }

    Ok(attempt)
}

/// Runs the download, and checks a finished one against `published`.
fn download_checked(
    address: &str,
    published: &str,
    part: &Path,
    progress: &mut dyn FnMut(u64),
    cancel: &AtomicBool,
) -> Result<Attempt, CoreError> {
    let attempt = run_curl(address, part, progress, cancel)?;
    if !matches!(attempt, Attempt::Finished) {
        return Ok(attempt);
    }

    progress(length_of(part));
    if matches(part, published)? {
        Ok(Attempt::Finished)
    } else {
        remove(part)?;
        Ok(Attempt::Damaged)
    }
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
                Some(CURL_HTTP_ERROR | CURL_BAD_RESUME) => Ok(Attempt::ResumeRefused),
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
