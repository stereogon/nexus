//! The document converter, from the window's side (2026-12-27): whether this Mac has one,
//! fetching Nexus's own in one click, and converting everything that waited for it.
//!
//! The decisions are `lecture-convert`'s and `lecture-fs`'s, as everywhere in this crate:
//! which release, how it is checked and where it goes; which documents are waiting and the
//! order a conversion is recorded in. This runs them on a worker thread, reports progress
//! down a channel, and lets the window stop a download it started.

use std::path::Path;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use lecture_convert::{ConverterSetup, LIBREOFFICE, LibreOfficeConverter, SetupOutcome};
use lecture_core::ConversionState;
use lecture_fs::{
    AtomicFsStorage, Importer, ManifestStore, SystemClock, VaultLoader, VaultRoot, logging,
};
use serde::Serialize;
use tauri::State;
use tauri::ipc::Channel;

use crate::vault::CommandError;

/// The one download this window can have running, and the switch that stops it.
#[derive(Debug, Default)]
pub struct ConverterJob {
    running: AtomicBool,
    cancel: AtomicBool,
}

/// What the window needs to offer the converter, or not.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConverterStatus {
    /// Whether a `LibreOffice` is here already, the person's own or Nexus's.
    pub installed: bool,
    /// The version the download would install.
    pub version: &'static str,
    /// How big the download is, in bytes, for the button and the bar.
    pub download_bytes: u64,
}

/// How converting the waiting documents went.
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Converted {
    /// Documents that are PDFs now.
    pub converted: usize,
    /// Documents the converter could not turn into a PDF; their originals are kept.
    pub failed: usize,
}

/// Whether this Mac has a converter, and what the download would be.
#[tauri::command]
#[must_use]
pub fn converter_status() -> ConverterStatus {
    ConverterStatus {
        installed: LibreOfficeConverter::is_available(),
        version: LIBREOFFICE.version,
        download_bytes: LIBREOFFICE.bytes,
    }
}

/// Downloads and installs Nexus's own `LibreOffice`, sending bytes received to `progress`.
///
/// Answers `"installed"` or `"cancelled"`.
///
/// # Errors
///
/// `ERR_CONVERTER_ALREADY_DOWNLOADING` while a download is running, and as
/// [`ConverterSetup::install`] for the download, its check and its unpacking.
#[tauri::command]
pub async fn install_converter(
    job: State<'_, Arc<ConverterJob>>,
    progress: Channel<u64>,
) -> Result<&'static str, CommandError> {
    let job = Arc::clone(&job);
    if job
        .running
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err(CommandError {
            code: "ERR_CONVERTER_ALREADY_DOWNLOADING",
            remediation: "The converter is already downloading. It carries on by itself; \
                          the bar shows how far it has got.",
        });
    }
    job.cancel.store(false, Ordering::SeqCst);

    let worker = Arc::clone(&job);
    let finished = tauri::async_runtime::spawn_blocking(move || install(&worker, &progress)).await;
    job.running.store(false, Ordering::SeqCst);

    finished.map_err(|_| CommandError {
        code: "ERR_CONVERTER_INTERRUPTED",
        remediation: "The converter's download stopped before it finished. What had arrived \
                      is kept; try again and it carries on from there.",
    })?
}

/// Stops the running download, if there is one. What has arrived is kept for next time.
///
/// `State` is taken by value because Tauri hands it over that way, as `open_document` found
/// for `AppHandle`; the allow is on this function alone.
#[allow(
    clippy::needless_pass_by_value,
    reason = "Tauri passes managed State to a command by value"
)]
#[tauri::command]
pub fn cancel_converter_install(job: State<'_, Arc<ConverterJob>>) {
    job.cancel.store(true, Ordering::SeqCst);
}

/// Converts every document in the vault that is waiting for a converter.
///
/// # Errors
///
/// `ERR_NO_CONVERTER` if there is still no converter, and as the vault's loading and each
/// conversion's saves. A document that stops the run is left waiting, as is everything after
/// it, so running this again carries on.
#[tauri::command]
pub async fn convert_waiting(vault: String) -> Result<Converted, CommandError> {
    tauri::async_runtime::spawn_blocking(move || convert_all_waiting(&vault))
        .await
        .map_err(|_| CommandError {
            code: "ERR_CONVERSION_INTERRUPTED",
            remediation: "Converting stopped before it finished. Your documents and their \
                          originals are safe; anything not yet converted is still waiting, \
                          and converting again carries on.",
        })?
}

/// The blocking half of [`install_converter`].
fn install(job: &ConverterJob, progress: &Channel<u64>) -> Result<&'static str, CommandError> {
    let setup = ConverterSetup::for_this_mac()?;
    let mut report = |bytes: u64| {
        // Progress only. A window that has gone away cannot be told, and the download it
        // asked for carries on and is used the next time it opens.
        let _ = progress.send(bytes);
    };

    match setup.install(&LIBREOFFICE, &mut report, &job.cancel) {
        Ok(SetupOutcome::Installed) => Ok("installed"),
        Ok(SetupOutcome::Cancelled) => Ok("cancelled"),
        Err(error) => {
            logging::failure("set up the converter", &error);
            Err(error.into())
        }
    }
}

/// The blocking half of [`convert_waiting`], public as the testable unit.
///
/// # Errors
///
/// See [`convert_waiting`].
pub fn convert_all_waiting(vault: &str) -> Result<Converted, CommandError> {
    let root = VaultRoot::open(Path::new(vault))?;
    let Some(converter) = LibreOfficeConverter::discover(AtomicFsStorage::new(root.clone()))?
    else {
        return Err(CommandError {
            code: "ERR_NO_CONVERTER",
            remediation: "There is no converter on this Mac yet, so nothing was converted. \
                          Your documents are kept and waiting; download the converter, and \
                          they convert by themselves.",
        });
    };

    let loaded = VaultLoader::new(ManifestStore::new(
        AtomicFsStorage::new(root.clone()),
        SystemClock,
    ))
    .load()?;
    let importer = Importer::new(AtomicFsStorage::new(root), SystemClock);
    let mut done = Converted::default();

    for held in &loaded.bundles {
        let waiting = held
            .manifest()
            .source()
            .is_some_and(|source| source.conversion().state() == ConversionState::Queued);
        if !waiting {
            continue;
        }

        let outcome = importer.convert_waiting(held.directory(), &converter)?;
        if let Some(error) = &outcome.conversion_error {
            logging::failure("convert a waiting document", error);
            done.failed += 1;
        } else {
            done.converted += 1;
        }
    }

    Ok(done)
}
