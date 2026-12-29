//! Copying `LibreOffice.app` out of its downloaded disk image (2026-12-27).
//!
//! The image is attached with the Mac's own `hdiutil`: read-only, at a folder of Nexus's
//! choosing, and `-nobrowse`, so it never appears in Finder or on the desktop and nothing on
//! it is opened. The app is copied off with `ditto`, which keeps the code signature and
//! extended attributes a plain copy can lose, into a staging folder; only a complete copy is
//! then renamed into place, so a copy cut short never looks installed.
//!
//! The copy must meet the release's signer before it is moved into place (amended
//! 2026-12-29): `codesign --verify --deep --strict` checks the signature of every file in the
//! bundle against the code requirement, so an app that is unsigned, signed by someone else,
//! or altered after signing never becomes the converter. It is the copy that is checked, not
//! the image, because the copy is what Nexus will run.
//!
//! The image is detached however the copy ends: [`Mounted`] detaches when it is dropped, on
//! the error paths as much as the successful one.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use lecture_core::{ConverterSetupFailure, CoreError};
use lecture_fs::logging;

use crate::download::io_error;
use crate::libreoffice::unique_name;

/// The app's folder name, at the image's root and once installed.
pub(crate) const APP_NAME: &str = "LibreOffice.app";

/// Copies [`APP_NAME`] from the disk image at `image` to `destination`, working in `beside`,
/// if the copy meets the code requirement `signer`.
///
/// `destination` is replaced if something is already there: it is Nexus's own copy, and
/// reaching this means that copy could not be run.
///
/// # Errors
///
/// [`ConverterSetupFailure::Unpackable`] if the image cannot be attached or holds no app,
/// [`ConverterSetupFailure::NotSaved`] if the copy cannot be written,
/// [`ConverterSetupFailure::NotGenuine`] if it does not meet `signer`, and
/// [`CoreError::Io`] if a working folder cannot be made or moved.
pub(crate) fn install_app(
    image: &Path,
    beside: &Path,
    destination: &Path,
    signer: &str,
) -> Result<(), CoreError> {
    let mounted = Mounted::attach(image, &beside.join(unique_name("mount")))?;
    let app = mounted.point.join(APP_NAME);
    if !app.is_dir() {
        return Err(CoreError::ConverterSetup(ConverterSetupFailure::Unpackable));
    }

    let staging = beside.join(unique_name("staging"));
    let copied = staging.join(APP_NAME);
    let status = Command::new("/usr/bin/ditto")
        .arg("--")
        .arg(&app)
        .arg(&copied)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|source| io_error("copy the converter", &copied, source))?;
    drop(mounted);

    if !status.success() {
        remove_dir(&staging)?;
        return Err(CoreError::ConverterSetup(ConverterSetupFailure::NotSaved));
    }
    if !meets(&copied, signer)? {
        remove_dir(&staging)?;
        return Err(CoreError::ConverterSetup(ConverterSetupFailure::NotGenuine));
    }

    if destination.exists() {
        let replaced = beside.join(unique_name("replaced"));
        fs::rename(destination, &replaced)
            .map_err(|source| io_error("set aside the old converter", destination, source))?;
        remove_dir(&replaced)?;
    }
    fs::rename(&copied, destination)
        .map_err(|source| io_error("install the converter", destination, source))?;

    remove_dir(&staging)
}

/// Whether the app at `app` is signed, intact, and meets the code requirement `signer`.
fn meets(app: &Path, signer: &str) -> Result<bool, CoreError> {
    Command::new("/usr/bin/codesign")
        .args(["--verify", "--deep", "--strict"])
        .arg(format!("-R={signer}"))
        .arg("--")
        .arg(app)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|status| status.success())
        .map_err(|source| io_error("check the converter's signature", app, source))
}

/// An attached disk image, detached when this is dropped.
struct Mounted {
    point: PathBuf,
}

impl Mounted {
    fn attach(image: &Path, point: &Path) -> Result<Self, CoreError> {
        fs::create_dir_all(point)
            .map_err(|source| io_error("make a folder to open the converter in", point, source))?;

        let status = Command::new("/usr/bin/hdiutil")
            .args(["attach", "-nobrowse", "-readonly", "-noautoopen", "-quiet"])
            .arg("-mountpoint")
            .arg(point)
            // `hdiutil` takes no `--`; the image is a path Nexus made, in its own folder.
            .arg(image)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .map_err(|source| io_error("open the converter's disk image", image, source))?;

        if status.success() {
            Ok(Self {
                point: point.to_path_buf(),
            })
        } else {
            remove_dir(point)?;
            Err(CoreError::ConverterSetup(ConverterSetupFailure::Unpackable))
        }
    }
}

impl Drop for Mounted {
    /// Detaches the image and removes its empty mount folder.
    ///
    /// A failure here cannot be returned from a drop, and nothing the person has is at stake:
    /// an image left attached is read-only and is detached at the next restart. So it is
    /// logged, by code, and the install carries on.
    fn drop(&mut self) {
        let detached = Command::new("/usr/bin/hdiutil")
            .args(["detach", "-quiet"])
            .arg(&self.point)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .is_ok_and(|status| status.success());

        let cleaned = detached && fs::remove_dir(&self.point).is_ok();
        if !cleaned {
            logging::failure(
                "detach the converter's disk image",
                &CoreError::ConverterSetup(ConverterSetupFailure::Unpackable),
            );
        }
    }
}

/// Removes one of the converter's own working folders, if it is there.
fn remove_dir(path: &Path) -> Result<(), CoreError> {
    match fs::remove_dir_all(path) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(io_error(
            "tidy away the converter's working folder",
            path,
            error,
        )),
        _ => Ok(()),
    }
}
