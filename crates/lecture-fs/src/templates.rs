//! The person's own note templates, shared by every vault (2026-12-29).
//!
//! `~/Library/Application Support/Nexus/Templates/`, one Markdown file per template, named
//! as the template is: `Lab write-up.md`. The user's decision, recorded in `PROGRESS.md`
//! (2026-12-29): in Application Support, where Nexus keeps everything else that is not one
//! vault's, so every vault sees the same templates. Not in a vault's `.nexus/`, which by rule
//! holds only what is safe to delete, and these are written by the person; and not in a
//! vault at all, so a template is never listed, searched or synced as a note.
//!
//! The folder is the person's as much as Nexus's — they may add, rename and edit files there
//! in any editor — so reading it is forgiving: a file that is not Markdown, is hidden, or
//! will not read is passed over, and the last is logged by code. Writing goes through the
//! atomic path like every other write.

use std::fs;
use std::path::{Path, PathBuf};

use lecture_core::{CoreError, Label, RelativePath, Slug};
use serde::Serialize;

use crate::error::io_error;
use crate::logging;
use crate::storage::AtomicFsStorage;
use crate::vault_root::VaultRoot;

/// The folder's name, inside Nexus's Application Support folder.
pub const TEMPLATES_DIR_NAME: &str = "Templates";

/// What a template file may hold. Far more than any note's skeleton; the cap only stops a
/// stray large file in the folder being read into the picker.
pub const MAX_TEMPLATE_BYTES: u64 = 256 * 1024;

const EXTENSION: &str = "md";

/// How far numbering goes before a save gives up rather than search without end.
pub const MAX_NUMBERED: u32 = 999;

/// One of the person's templates.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OwnTemplate {
    /// Its file's name without `.md`, which is how it is shown.
    pub name: String,
    /// The Markdown, with fill-ins.
    pub body: String,
}

/// The templates folder under `base`, Nexus's Application Support folder.
#[must_use]
pub fn templates_dir(base: &Path) -> PathBuf {
    base.join(TEMPLATES_DIR_NAME)
}

/// Every template in the folder under `base`, by name, ignoring case.
///
/// No folder yet is no templates, not a failure: it is made by the first save.
///
/// # Errors
///
/// Returns [`CoreError::Io`] if the folder is there and cannot be listed.
pub fn list(base: &Path) -> Result<Vec<OwnTemplate>, CoreError> {
    let folder = templates_dir(base);
    let entries = match fs::read_dir(&folder) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(io_error("list your templates", &folder, error)),
    };

    let mut templates: Vec<OwnTemplate> = entries
        .filter_map(Result::ok)
        .filter_map(|entry| read_one(&entry.path()))
        .collect();
    templates.sort_by_key(|template| template.name.to_lowercase());

    Ok(templates)
}

/// The template at `path`, if it is one that can be read.
fn read_one(path: &Path) -> Option<OwnTemplate> {
    let name = path.file_stem()?.to_str()?;
    if name.starts_with('.') || path.extension()?.to_str()? != EXTENSION || !path.is_file() {
        return None;
    }

    let read = fs::metadata(path)
        .and_then(|metadata| {
            if metadata.len() > MAX_TEMPLATE_BYTES {
                Err(std::io::Error::from(std::io::ErrorKind::FileTooLarge))
            } else {
                fs::read_to_string(path)
            }
        })
        .map_err(|error| io_error("read a template", path, error));

    match read {
        Ok(body) => Some(OwnTemplate {
            name: name.to_owned(),
            body,
        }),
        Err(error) => {
            logging::failure("read a template", &error);
            None
        }
    }
}

/// Saves `body` as a template called `name` under `base`, returning the name it was saved as.
///
/// A name already taken gets a number, as Finder does — `Lab write-up 2` — so a save never
/// replaces a template the person already has.
///
/// # Errors
///
/// Returns [`CoreError::InvalidName`] if `name` cannot be a file name,
/// [`CoreError::NameAlreadyTaken`] if [`MAX_NUMBERED`] templates of that name exist already,
/// and [`CoreError::Io`] if the folder cannot be made or written.
pub fn save(base: &Path, name: &str, body: &str) -> Result<String, CoreError> {
    let name = Label::parse(name.trim())?;
    let folder = templates_dir(base);
    fs::create_dir_all(&folder)
        .map_err(|error| io_error("make the templates folder", &folder, error))?;
    let storage = AtomicFsStorage::new(VaultRoot::open(&folder)?);

    for number in 1..=MAX_NUMBERED {
        let saved_as = if number == 1 {
            name.as_str().to_owned()
        } else {
            format!("{} {number}", name.as_str())
        };
        let file = RelativePath::root_level(Slug::parse(&format!("{saved_as}.{EXTENSION}"))?);
        if !storage.exists(&file)? {
            storage.write(&file, body.as_bytes())?;
            return Ok(saved_as);
        }
    }

    Err(CoreError::NameAlreadyTaken {
        path: format!("{}.{EXTENSION}", name.as_str()),
    })
}
