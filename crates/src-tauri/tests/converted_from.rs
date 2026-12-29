//! What a row says a document was before it became a PDF (2026-12-29), read from the original
//! its bundle keeps, so the notes beside it can suggest templates that suit it.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use lecture_core::{
    Conversion, FixedClock, Label, Manifest, OrderKey, RelativePath, Source, Timestamp,
};
use lecture_fs::{AtomicFsStorage, ManifestStore, VaultRoot};
use nexus_app::vault::open_vault;
use tempfile::TempDir;

const CREATED: &str = "2026-12-29T09:00:00Z";

fn save(vault: &TempDir, directory: &str, manifest: &Manifest) {
    let at = RelativePath::parse(directory).unwrap();
    let storage = AtomicFsStorage::new(VaultRoot::open(vault.path()).unwrap());
    storage.create_dir(&at).unwrap();
    ManifestStore::new(storage, FixedClock::new(Timestamp::parse(CREATED).unwrap()))
        .save(&at, manifest)
        .unwrap();
}

fn document(vault: &TempDir, directory: &str, sequence: &str, original: Option<&str>) {
    let conversion = if original.is_some() {
        Conversion::queued()
    } else {
        Conversion::not_required()
    };
    let source = Source::new(
        RelativePath::parse("source/document.pdf").unwrap(),
        original.map(|name| RelativePath::parse(name).unwrap()),
        conversion,
    )
    .unwrap();
    let manifest = Manifest::new(
        Label::parse(directory).unwrap(),
        OrderKey::parse(sequence).unwrap(),
        source,
        Timestamp::parse(CREATED).unwrap(),
    );
    save(vault, directory, &manifest);
}

#[test]
fn a_row_says_whether_its_document_came_from_slides_or_word() {
    let vault = TempDir::new().unwrap();
    document(&vault, "deck", "a0", Some("source/original.pptx"));
    document(&vault, "old-deck", "a1", Some("source/original.ppt"));
    document(&vault, "report", "a2", Some("source/original.docx"));
    document(&vault, "paper", "a3", None);
    let note = Manifest::note(
        Label::parse("Plain").unwrap(),
        OrderKey::parse("a4").unwrap(),
        Timestamp::parse(CREATED).unwrap(),
    );
    save(&vault, "plain", &note);

    let summary = open_vault(&vault.path().display().to_string()).unwrap();
    let from = |directory: &str| {
        summary
            .lectures
            .iter()
            .find(|row| row.directory == directory)
            .unwrap()
            .from
    };

    assert_eq!(from("deck"), Some("slides"));
    assert_eq!(from("old-deck"), Some("slides"));
    assert_eq!(from("report"), Some("word"));
    assert_eq!(from("paper"), None, "a PDF imported as one");
    assert_eq!(from("plain"), None, "a note has no document");
}
