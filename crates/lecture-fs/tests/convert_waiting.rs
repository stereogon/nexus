//! Converting a document that was imported before any converter was here (2026-12-27).
//!
//! The converter's one-click download ends by taking up every waiting document, so what
//! matters is that it finishes exactly the conversions an import without a converter left,
//! through the same saves, and touches nothing else.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

#[path = "support/import_converter.rs"]
mod import_converter;
#[path = "support/import_vault.rs"]
mod import_vault;

use std::fs;

use lecture_core::{ConversionState, RelativePath};

use import_converter::{Behaviour, stub};
use import_vault::{Fixture, request};

fn bundle() -> RelativePath {
    RelativePath::parse("cs454/raft").unwrap()
}

#[test]
fn a_waiting_deck_is_converted_once_a_converter_is_here() {
    let fixture = Fixture::new();
    let deck = b"PK\x03\x04 a slide deck";
    let file = fixture.waiting("week3.pptx", deck);
    let imported = fixture.importer().import(&request(&file), None).unwrap();
    assert_eq!(
        imported.manifest.source().unwrap().conversion().state(),
        ConversionState::Queued
    );

    let converted = fixture
        .importer()
        .convert_waiting(&bundle(), &stub(&fixture.vault, Behaviour::Converts))
        .unwrap();
    let source = converted.manifest.source().unwrap();

    assert_eq!(source.conversion().state(), ConversionState::Ready);
    assert!(source.document_is_ready());
    assert!(fixture.in_bundle("document.pdf").is_file());
    assert_eq!(
        source.original_fingerprint(),
        imported.manifest.source().unwrap().original_fingerprint(),
        "the original is the same file it was at import"
    );
    assert_eq!(
        fs::read(fixture.in_bundle("original.pptx")).unwrap(),
        deck,
        "the original is kept, untouched"
    );
}

#[test]
fn the_manifest_says_converting_while_the_converter_runs() {
    // The same second save as an import, so a conversion killed half way is detectable.
    let fixture = Fixture::new();
    let file = fixture.waiting("week3.pptx", b"PK\x03\x04 a slide deck");
    fixture.importer().import(&request(&file), None).unwrap();
    let watching = stub(&fixture.vault, Behaviour::ConvertsAndWatchesTheManifest);

    fixture
        .importer()
        .convert_waiting(&bundle(), &watching)
        .unwrap();

    assert_eq!(*watching.seen.borrow(), Some(ConversionState::Converting));
}

#[test]
fn a_conversion_that_fails_is_recorded_with_its_reason() {
    let fixture = Fixture::new();
    let file = fixture.waiting("week3.pptx", b"PK\x03\x04 a slide deck");
    fixture.importer().import(&request(&file), None).unwrap();

    let outcome = fixture
        .importer()
        .convert_waiting(&bundle(), &stub(&fixture.vault, Behaviour::Fails))
        .unwrap();

    assert_eq!(
        outcome.manifest.source().unwrap().conversion().state(),
        ConversionState::Failed
    );
    assert_eq!(
        outcome.conversion_error.unwrap().code(),
        "ERR_CONVERSION_FAILED"
    );
    assert!(fixture.in_bundle("original.pptx").is_file());
}

#[test]
fn a_pdf_is_left_exactly_as_it_was() {
    let fixture = Fixture::new();
    let file = fixture.waiting("week3.pdf", b"%PDF-1.7 a document");
    fixture.importer().import(&request(&file), None).unwrap();
    let before = fs::read(fixture.in_bundle("../manifest.json")).unwrap();
    let watching = stub(&fixture.vault, Behaviour::ConvertsAndWatchesTheManifest);

    let outcome = fixture
        .importer()
        .convert_waiting(&bundle(), &watching)
        .unwrap();

    assert_eq!(
        outcome.manifest.source().unwrap().conversion().state(),
        ConversionState::NotRequired
    );
    assert_eq!(*watching.seen.borrow(), None, "no converter ran");
    assert_eq!(
        fs::read(fixture.in_bundle("../manifest.json")).unwrap(),
        before,
        "nothing was saved"
    );
}

#[test]
fn a_finished_conversion_is_not_redone() {
    let fixture = Fixture::new();
    let file = fixture.waiting("week3.pptx", b"PK\x03\x04 a slide deck");
    fixture
        .importer()
        .import(
            &request(&file),
            Some(&stub(&fixture.vault, Behaviour::Converts)),
        )
        .unwrap();
    let watching = stub(&fixture.vault, Behaviour::ConvertsAndWatchesTheManifest);

    let outcome = fixture
        .importer()
        .convert_waiting(&bundle(), &watching)
        .unwrap();

    assert_eq!(
        outcome.manifest.source().unwrap().conversion().state(),
        ConversionState::Ready
    );
    assert_eq!(*watching.seen.borrow(), None, "no converter ran");
}

#[test]
fn a_converter_for_other_formats_leaves_it_waiting() {
    // Still `Queued`, not `Failed`: nothing tried and could not.
    let fixture = Fixture::new();
    let file = fixture.waiting("week3.pptx", b"PK\x03\x04 a slide deck");
    fixture.importer().import(&request(&file), None).unwrap();

    let outcome = fixture
        .importer()
        .convert_waiting(&bundle(), &stub(&fixture.vault, Behaviour::HandlesNothing))
        .unwrap();

    assert_eq!(
        outcome.manifest.source().unwrap().conversion().state(),
        ConversionState::Queued
    );
    assert!(outcome.conversion_error.is_none());
}
