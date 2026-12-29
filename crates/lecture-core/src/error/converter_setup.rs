//! Why getting the document converter onto this Mac did not work (2026-12-27).
//!
//! `LibreOffice` is fetched once, on request, the first time a slide deck or Word file needs
//! it. Each way that can stop is said here with what is safe and what to do, the same as any
//! other failure: the reader is mid-import, and the one thing they must hear is that their
//! file is kept and waiting.
//!
//! Its own type, carried by [`CoreError::ConverterSetup`](super::CoreError::ConverterSetup),
//! because the variant list had reached the 300-line limit and `core_error.rs` already named
//! layering as the answer.

use thiserror::Error;

/// The step at which setting up the converter stopped.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
#[non_exhaustive]
pub enum ConverterSetupFailure {
    /// No download address answered, or every one broke off.
    #[error("no download address could be reached")]
    Unreachable,
    /// The file that arrived is not the one its publisher says it is.
    #[error("the download did not match its published checksum")]
    Damaged,
    /// The download could not be written to this Mac.
    #[error("the download could not be saved")]
    NotSaved,
    /// The download was right, but its disk image could not be opened or copied from.
    #[error("the converter could not be unpacked")]
    Unpackable,
    /// The app unpacked, but is not signed by its publisher and notarised by Apple.
    #[error("the converter is not signed by its publisher")]
    NotGenuine,
}

impl ConverterSetupFailure {
    /// A stable identifier, never reworded once shipped.
    #[must_use]
    pub const fn code(self) -> &'static str {
        match self {
            Self::Unreachable => "ERR_CONVERTER_UNREACHABLE",
            Self::Damaged => "ERR_CONVERTER_DOWNLOAD_DAMAGED",
            Self::NotSaved => "ERR_CONVERTER_NOT_SAVED",
            Self::Unpackable => "ERR_CONVERTER_UNPACKABLE",
            Self::NotGenuine => "ERR_CONVERTER_NOT_GENUINE",
        }
    }

    /// What to tell the person, and what to do next.
    #[must_use]
    pub const fn remediation(self) -> &'static str {
        match self {
            Self::Unreachable => {
                "The converter could not be downloaded, so nothing was installed. Your \
                 documents are kept and waiting. Check you are online, then try again; \
                 what had already arrived is kept, so it carries on from there."
            }
            Self::Damaged => {
                "The converter did not arrive intact, so it was thrown away rather than \
                 run. Nothing was installed, and your documents are \
                 kept and waiting. Try again; a fresh copy is downloaded."
            }
            Self::NotSaved => {
                "The converter could not be saved on this Mac, so nothing was installed. \
                 It needs about 1.2 GB free. Your documents are kept and waiting; free some \
                 space, then try again."
            }
            Self::Unpackable => {
                "The converter downloaded, but could not be unpacked, so nothing was \
                 installed. Your documents are kept and waiting. Try again, or install \
                 LibreOffice from libreoffice.org, which Nexus uses as well."
            }
            Self::NotGenuine => {
                "The converter that arrived is not signed by The Document Foundation, who \
                 make LibreOffice, so it was thrown away rather than run. Nothing was \
                 installed, and your documents are kept and waiting. Try again later, or \
                 install LibreOffice from libreoffice.org, which Nexus uses as well."
            }
        }
    }
}
