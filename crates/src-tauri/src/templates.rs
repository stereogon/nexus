//! The person's own note templates, shared by every vault (2026-12-29).
//!
//! A thin adapter over `lecture_fs::templates`, which keeps them in
//! `~/Library/Application Support/Nexus/Templates/`. The built-in twelve are not here: they
//! ship with the window, as Markdown in `src/templates/built-in/`, and are never written
//! into this folder.

use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use lecture_core::CoreError;
use lecture_fs::state_base;
use lecture_fs::templates::{self, OwnTemplate, templates_dir};

use crate::folders::blocking;
use crate::vault::CommandError;

/// Nexus's Application Support folder for this user.
fn base() -> Result<PathBuf, CoreError> {
    let home = std::env::var_os("HOME").ok_or(CoreError::HomeDirectoryUnavailable)?;

    Ok(state_base(Path::new(&home)))
}

/// Every one of the person's templates, by name.
///
/// # Errors
///
/// Returns [`CommandError`] if the templates folder is there and cannot be listed.
#[tauri::command]
pub async fn own_templates() -> Result<Vec<OwnTemplate>, CommandError> {
    blocking(|| Ok(templates::list(&base()?)?)).await
}

/// Saves `body` as a template called `name`, returning the name it was saved as.
///
/// # Errors
///
/// Returns [`CommandError`] if `name` cannot be a file name or the file cannot be written.
#[tauri::command]
pub async fn save_template(name: String, body: String) -> Result<String, CommandError> {
    blocking(move || Ok(templates::save(&base()?, &name, &body)?)).await
}

/// Opens the templates folder in Finder, making it first if no template has been saved yet.
///
/// # Errors
///
/// Returns [`CommandError`] if the folder cannot be made or Finder cannot be asked to open it.
#[tauri::command]
pub async fn show_templates() -> Result<(), CommandError> {
    blocking(|| {
        let folder = templates_dir(&base()?);
        std::fs::create_dir_all(&folder).map_err(|source| CoreError::Io {
            operation: "make the templates folder",
            path: folder.display().to_string(),
            source,
        })?;

        // `open` documents no `--`; the folder is an absolute path, so it begins with `/`
        // and cannot be read as an option.
        let opened = Command::new("/usr/bin/open")
            .arg(&folder)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .map_err(|source| CoreError::Io {
                operation: "open the templates folder in Finder",
                path: folder.display().to_string(),
                source,
            })?;

        if opened.success() {
            Ok(())
        } else {
            Err(CommandError {
                code: "ERR_TEMPLATES_NOT_SHOWN",
                remediation: "Finder could not open your templates folder. It is in your \
                              Library folder, under Application Support, Nexus, Templates.",
            })
        }
    })
    .await
}
