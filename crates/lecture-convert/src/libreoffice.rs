//! Converting documents by driving `LibreOffice` in headless mode.
//!
//! The only converter, as of 2026-10-28. It handles all four non-PDF formats and runs
//! without a GUI, and the `osascript` fallback that `claude-spec.md` §2.2 named beside it
//! was built, tried against the real applications, and then removed — reasoning in
//! `PROGRESS.md`, with the spec amended beside the original requirement.
//!
//! # The output name is `LibreOffice`'s to choose, not ours
//!
//! `soffice --convert-to pdf --outdir X original.pptx` writes `X/original.pdf` — the
//! *input's* stem, not whatever we wanted it called. So the conversion produces
//! `source/original.pdf` and that file is then moved onto `source/document.pdf`. Both
//! paths are inside the vault, so the move is a same-filesystem rename and therefore
//! atomic: nothing ever sees a half-written `document.pdf`.
//!
//! # A success that produced nothing is a failure
//!
//! `LibreOffice` can exit 0 having written no file at all — a filter it does not have, a
//! document it could not parse. Trusting the exit status alone would record a `Ready`
//! conversion pointing at a PDF that is not there. So the output is checked for existence
//! and for being non-empty before anything is moved into place.

use std::ffi::OsString;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

use lecture_core::{ConversionRequest, CoreError, DocumentConverterPort, DocumentFormat, Label};
use lecture_fs::{AtomicFsStorage, state_base};

use crate::output;
use crate::setup::ConverterSetup;

/// Where a `.dmg` install of `LibreOffice` puts its binary.
///
/// Checked before `$PATH`, because this is where it is on a machine where someone ran
/// `brew install --cask libreoffice` or dragged the app to Applications, and a `soffice`
/// shim on `$PATH` is the rarer case.
pub const SOFFICE_BUNDLE_PATH: &str = "/Applications/LibreOffice.app/Contents/MacOS/soffice";

/// The directory, under this device's own state, that isolated profiles are made in.
const PROFILES_DIR: &str = "converters";

/// What this converter is recorded as in `manifest.json`.
///
/// Lives here, not in `lecture-core`: which tools exist is adapter knowledge, and the
/// domain deliberately knows no converter by name.
pub const CONVERTER_LABEL: &str = "libreoffice";

/// Converts documents with a headless `LibreOffice`.
pub struct LibreOfficeConverter {
    binary: PathBuf,
    profiles: PathBuf,
    storage: AtomicFsStorage,
    label: Label,
}

impl LibreOfficeConverter {
    /// Finds `LibreOffice` if it is installed, or returns `None`.
    ///
    /// `None` is not an error. No converter installed is the expected state of a machine
    /// that has only ever imported PDFs, and `CLAUDE.md` §3 requires the app to work
    /// there. The caller leaves the conversion `Queued`, which stays true and becomes
    /// useful the moment `LibreOffice` is installed.
    ///
    /// # Errors
    ///
    /// Returns [`CoreError::HomeDirectoryUnavailable`] if this device's state directory
    /// cannot be located, since that is where the isolated profile has to live.
    pub fn discover(storage: AtomicFsStorage) -> Result<Option<Self>, CoreError> {
        let home = std::env::home_dir().ok_or(CoreError::HomeDirectoryUnavailable)?;
        let base = state_base(&home);
        let Some(binary) = find_soffice(&ConverterSetup::new(&base)) else {
            return Ok(None);
        };

        Self::at(binary, &base, storage).map(Some)
    }

    /// Whether any `LibreOffice` is here to convert with: the person's own or Nexus's.
    ///
    /// What decides whether the window offers the converter's download (2026-12-27).
    #[must_use]
    pub fn is_available() -> bool {
        ConverterSetup::for_this_mac().is_ok_and(|own| find_soffice(&own).is_some())
    }

    /// Uses the `LibreOffice` at `binary`, making its profiles under `profiles`.
    ///
    /// Taking the binary rather than finding it is what lets the spawning, exit-status and
    /// output-checking logic be tested against a stub on a machine with no `LibreOffice` —
    /// and it is needed regardless, because the binary lives in two different places
    /// depending on how it was installed.
    ///
    /// # Errors
    ///
    /// Returns [`CoreError::InvalidName`] if [`CONVERTER_LABEL`] is not a usable label,
    /// which is a contradiction in this crate rather than something a caller can cause.
    /// It is still a `Result` rather than an `expect`: §4 bans the panic, and the name is
    /// validated by exactly the same rule as every other name written to a manifest.
    pub fn at(
        binary: PathBuf,
        profiles: &Path,
        storage: AtomicFsStorage,
    ) -> Result<Self, CoreError> {
        Ok(Self {
            binary,
            profiles: profiles.join(PROFILES_DIR),
            storage,
            label: Label::parse(CONVERTER_LABEL)?,
        })
    }

    /// Removes a profile directory this converter made.
    ///
    /// Best-effort on purpose: a left-behind profile costs disk space in this app's own
    /// state directory and nothing else, whereas failing a conversion that *worked*
    /// because the cleanup did not would be absurd. The path is one this function built
    /// from constants, never anything a person supplied.
    fn discard_profile(profile: &Path) {
        drop(fs::remove_dir_all(profile));
    }
}

impl DocumentConverterPort for LibreOfficeConverter {
    fn label(&self) -> &Label {
        &self.label
    }

    fn supports(&self, format: DocumentFormat) -> bool {
        // Everything it is asked to convert, which is every format that is not already a
        // PDF. This is the reason it is the preferred converter.
        format.needs_conversion()
    }

    fn convert(&self, request: &ConversionRequest) -> Result<(), CoreError> {
        let original = self.storage.root().resolve(request.original())?;
        let produced = output::intermediate_path(request)?;
        let outdir = self.storage.root().resolve(&produced)?;
        let outdir = outdir
            .as_path()
            .parent()
            .ok_or(CoreError::InvalidManifest {
                reason: "the converted document has nowhere to be written",
            })?
            .to_owned();

        let profile = self.profiles.join(unique_name("libreoffice"));
        fs::create_dir_all(&profile).map_err(|error| CoreError::Io {
            operation: "create a converter profile",
            path: profile.display().to_string(),
            source: error,
        })?;

        let status = Command::new(&self.binary)
            .args(command_arguments(&profile, &outdir, original.as_path()))
            .status();

        Self::discard_profile(&profile);

        let status = status.map_err(|error| CoreError::Io {
            operation: "run the converter",
            path: self.binary.display().to_string(),
            source: error,
        })?;

        if !status.success() {
            return Err(CoreError::ConversionFailed {
                converter: CONVERTER_LABEL.to_owned(),
                reason: "it exited with an error",
            });
        }

        // Exit 0 is not evidence of a PDF, so the output is checked before anything is
        // moved into place.
        output::commit(
            &self.storage,
            &produced,
            request.document(),
            CONVERTER_LABEL,
        )
    }
}

/// The exact arguments `soffice` is run with.
///
/// A free function taking paths, so the argument list can be asserted in a test without
/// `LibreOffice` being installed. Getting this wrong is the likeliest way for the adapter
/// to fail on a machine that *does* have it, and it is the one part that cannot be
/// observed here.
#[must_use]
pub fn command_arguments(profile: &Path, outdir: &Path, original: &Path) -> Vec<OsString> {
    let installation = OsString::from(format!(
        "-env:UserInstallation=file://{}",
        percent_encoded(profile)
    ));

    vec![
        // First, so the isolated profile is in force before anything else is interpreted.
        installation,
        OsString::from("--headless"),
        OsString::from("--convert-to"),
        OsString::from("pdf"),
        OsString::from("--outdir"),
        outdir.as_os_str().to_owned(),
        original.as_os_str().to_owned(),
    ]
}

/// Percent-encodes a path for use inside a `file://` URL.
///
/// `-env:UserInstallation` takes a **URL**, not a path, and `soffice` answers a malformed
/// one by throwing inside `Desktop::Init` and calling `abort()` -- which macOS reports to
/// the person as "soffice quit unexpectedly", with no PDF and nothing in our own log to say
/// why. A space is enough to do it.
///
/// This was not hypothetical. The app's profile base is
/// `~/Library/Application Support/Nexus/...`, so **every** real conversion carried a space
/// into this URL and crashed, while every test passed, because a `TempDir` lands under
/// `/var/folders/...` where there is no space to encode. Reproduced both ways before fixing.
///
/// Everything outside the unreserved set is encoded, with `/` left alone because it is the
/// path separator the URL needs. That is stricter than the grammar requires and much
/// cheaper to be confident in than a table of what each URL component happens to permit.
fn percent_encoded(path: &Path) -> String {
    const HEX_DIGITS: [char; 16] = [
        '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F',
    ];

    let mut encoded = String::new();

    for byte in path.as_os_str().as_encoded_bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' | b'/' => {
                encoded.push(char::from(*byte));
            }
            // Non-UTF-8 bytes included: a path is bytes on this platform, and encoding them
            // is the only way one reaches `soffice` intact.
            other => {
                encoded.push('%');

                // Both nibbles are in `0..16`, so neither lookup can miss. `get` is used
                // regardless: §4 bans indexing that can panic, and this states the bound
                // instead of asking the reader to re-derive it from the shift.
                for nibble in [other >> 4, other & 0x0f] {
                    encoded.extend(HEX_DIGITS.get(usize::from(nibble)));
                }
            }
        }
    }

    encoded
}

/// A profile directory name no concurrent conversion will also choose.
///
/// `LibreOffice` locks a user profile, so two conversions sharing one would have the
/// second fail. A fresh directory each time costs its first-run setup and removes the
/// constraint entirely, which is the better trade while nothing here can measure that
/// cost.
///
/// The same need, a name nothing else running will choose, gives the converter's download
/// its disk-image mount and staging folders (2026-12-27), so the helper names the prefix.
pub(crate) fn unique_name(prefix: &str) -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |since| since.as_nanos());

    format!("{prefix}-{:x}-{:x}", std::process::id(), nanos)
}

/// Looks for `soffice` in Applications, then in Nexus's own copy, then on `$PATH`.
///
/// A `LibreOffice` the person installed comes first: they keep it up to date, and Nexus's own
/// copy is only ever fetched when there is none (2026-12-27).
fn find_soffice(own: &ConverterSetup) -> Option<PathBuf> {
    let bundled = PathBuf::from(SOFFICE_BUNDLE_PATH);
    if bundled.is_file() {
        return Some(bundled);
    }

    if own.is_installed() {
        return Some(own.soffice());
    }

    let path = std::env::var_os("PATH")?;
    std::env::split_paths(&path)
        .map(|directory| directory.join("soffice"))
        .find(|candidate| candidate.is_file())
}
