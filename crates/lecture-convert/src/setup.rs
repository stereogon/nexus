//! Getting `LibreOffice` onto this Mac in one click (2026-12-27).
//!
//! A person who imports a slide deck should not first have to go and install another
//! program. So the first time one needs converting, Nexus offers to fetch `LibreOffice`
//! itself: the [`ConverterRelease`] is downloaded, checked, and copied into Nexus's own
//! folder in Application Support. No installer runs, no password is asked for, and nothing
//! is added to Applications. A `LibreOffice` already installed is used instead, and nothing
//! is downloaded at all.
//!
//! Everything happens in `~/Library/Application Support/Nexus/LibreOffice/`, a folder Nexus
//! alone writes in: the download as a `.part` file until it is complete and checked, then
//! the app itself, and briefly the image's mount and a staging copy. The download is deleted
//! once the app is in place, so the 302 MB is not kept twice.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;

use lecture_core::{ConverterSetupFailure, CoreError};
use lecture_fs::state_base;

use crate::disk_image::{self, APP_NAME};
use crate::download::{self, Fetched, io_error};
use crate::release::ConverterRelease;

/// The folder under Nexus's Application Support that holds its own `LibreOffice`.
const SETUP_DIR: &str = "LibreOffice";

/// How a setup ended, when it did not fail.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SetupOutcome {
    /// The converter is installed and ready.
    Installed,
    /// The person stopped the download; what had arrived is kept for next time.
    Cancelled,
}

/// Nexus's own copy of `LibreOffice` on this Mac.
#[derive(Debug, Clone)]
pub struct ConverterSetup {
    home: PathBuf,
}

impl ConverterSetup {
    /// The copy kept under `state_base`, Nexus's Application Support folder.
    #[must_use]
    pub fn new(state_base: &Path) -> Self {
        Self {
            home: state_base.join(SETUP_DIR),
        }
    }

    /// The copy for this user.
    ///
    /// # Errors
    ///
    /// [`CoreError::HomeDirectoryUnavailable`] if the home folder cannot be found.
    pub fn for_this_mac() -> Result<Self, CoreError> {
        let home = std::env::home_dir().ok_or(CoreError::HomeDirectoryUnavailable)?;

        Ok(Self::new(&state_base(&home)))
    }

    /// Where its `soffice` is, whether or not it is installed yet.
    #[must_use]
    pub fn soffice(&self) -> PathBuf {
        self.home
            .join(APP_NAME)
            .join("Contents")
            .join("MacOS")
            .join("soffice")
    }

    /// Whether this copy is installed.
    #[must_use]
    pub fn is_installed(&self) -> bool {
        self.soffice().is_file()
    }

    /// Downloads `release` and installs it, reporting bytes received to `progress`.
    ///
    /// Safe to call again after any ending: a cancelled or broken download carries on where
    /// it stopped, and an install that was cut short is redone from the checked download.
    ///
    /// # Errors
    ///
    /// [`CoreError::ConverterSetup`] naming the step that stopped it, and
    /// [`CoreError::Io`] if Nexus's own folder cannot be made or tidied.
    pub fn install(
        &self,
        release: &ConverterRelease<'_>,
        progress: &mut dyn FnMut(u64),
        cancel: &AtomicBool,
    ) -> Result<SetupOutcome, CoreError> {
        fs::create_dir_all(&self.home)
            .map_err(|source| io_error("make the converter's folder", &self.home, source))?;

        let part = self
            .home
            .join(format!("LibreOffice-{}.dmg.part", release.version));
        if download::fetch(release, &part, progress, cancel)? == Fetched::Cancelled {
            return Ok(SetupOutcome::Cancelled);
        }

        let installed =
            disk_image::install_app(&part, &self.home, &self.home.join(APP_NAME), release.signer);
        if let Err(CoreError::ConverterSetup(ConverterSetupFailure::NotGenuine)) = installed {
            // Matching its published checksum, so it would only be refused again; a fresh
            // download is the one chance of a different answer.
            fs::remove_file(&part).map_err(|source| {
                io_error("remove a download that is not genuine", &part, source)
            })?;
        }
        installed?;
        fs::remove_file(&part)
            .map_err(|source| io_error("remove the finished download", &part, source))?;

        Ok(SetupOutcome::Installed)
    }
}
