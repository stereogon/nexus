//! Filesystem storage adapter for Nexus.
//!
//! This crate is where I/O lives. `lecture-core` holds the domain and is required to
//! compile for `aarch64-apple-ios`, so it may not touch the filesystem; everything that
//! does is here, behind types that make the dangerous operations hard to call wrongly.
//!
//! It is deliberately **not** required to build for iOS. When iCloud is involved, iOS
//! reaches the filesystem through `NSFileCoordinator` and plain `rename` is not the
//! right primitive, so the Phase 2 companion gets its own adapter. Sharing the domain
//! and splitting the adapters is the whole reason the boundary sits where it does.
//!
//! The entry point is [`AtomicFsStorage`]. It owns a [`VaultRoot`] and takes vault
//! paths rather than filesystem paths, so containment is checked on the way through
//! every call instead of being a step a caller could skip.

mod error;
mod staging;
mod unique;

pub mod annotation_store;
pub mod asset_store;
pub mod clock;
pub mod device_state;
mod device_word;
pub mod document_scan;
pub mod font;
pub mod ids;
mod import;
mod index_store;
pub mod last_vault;
pub mod logging;
mod manifest_store;
pub mod notes_store;
pub mod page_store;
pub mod page_tone;
pub mod pane_width;
mod renumber_store;
mod reorganize_store;
mod versioned;

pub mod storage;
pub mod templates;
pub mod theme;
pub mod toolbar;
pub mod vault;
pub mod vault_root;
pub mod window_layout;

pub use annotation_store::AnnotationStore;
pub use asset_store::{AssetSave, AssetStore, Refusal, assets_dir};
pub use clock::SystemClock;
pub use device_state::{APP_SUPPORT_DIR_NAME, DeviceStateStore, VAULTS_DIR_NAME, state_base};
pub use ids::SystemIds;
pub use import::{ImportOutcome, ImportRequest, Importer};
pub use index_store::VaultIndexStore;
pub use manifest_store::ManifestStore;
pub use notes_store::{Notes, NotesSave, NotesStore};
pub use page_store::{PageStore, PageSummary, PagesListing, page_path};
pub use renumber_store::{RenumberOutcome, VaultRenumber};
pub use reorganize_store::{ReorganizeOutcome, VaultReorganize};
pub use storage::AtomicFsStorage;
pub use vault::{FsVaultDirectory, LoadedVault, UnloadableLecture, VaultLoader};
pub use vault_root::{ResolvedPath, VaultRoot};
