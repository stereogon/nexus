//! The person's own templates, in a temporary stand-in for Application Support (2026-12-29).

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use std::fs;

use lecture_fs::templates::{self, MAX_TEMPLATE_BYTES, OwnTemplate, templates_dir};
use tempfile::TempDir;

fn names(base: &TempDir) -> Vec<String> {
    templates::list(base.path())
        .unwrap()
        .into_iter()
        .map(|template| template.name)
        .collect()
}

#[test]
fn no_folder_yet_is_no_templates() {
    let base = TempDir::new().unwrap();

    assert!(templates::list(base.path()).unwrap().is_empty());
    assert!(
        !templates_dir(base.path()).exists(),
        "listing makes nothing"
    );
}

#[test]
fn a_saved_template_is_a_markdown_file_named_as_it_is_and_is_listed() {
    let base = TempDir::new().unwrap();

    let saved = templates::save(base.path(), "  Lab write-up ", "## Aim\n{{cursor}}\n").unwrap();

    assert_eq!(saved, "Lab write-up");
    assert_eq!(
        fs::read_to_string(templates_dir(base.path()).join("Lab write-up.md")).unwrap(),
        "## Aim\n{{cursor}}\n"
    );
    assert_eq!(
        templates::list(base.path()).unwrap(),
        [OwnTemplate {
            name: "Lab write-up".to_owned(),
            body: "## Aim\n{{cursor}}\n".to_owned(),
        }]
    );
}

#[test]
fn a_name_already_taken_is_numbered_and_the_first_is_kept() {
    let base = TempDir::new().unwrap();

    templates::save(base.path(), "Lab write-up", "first").unwrap();
    let second = templates::save(base.path(), "Lab write-up", "second").unwrap();
    // APFS ignores case by default, so a name differing only in case is taken too.
    let third = templates::save(base.path(), "lab write-up", "third").unwrap();

    assert_eq!(second, "Lab write-up 2");
    assert_eq!(third, "lab write-up 3");
    let folder = templates_dir(base.path());
    assert_eq!(
        fs::read_to_string(folder.join("Lab write-up.md")).unwrap(),
        "first"
    );
    assert_eq!(
        fs::read_to_string(folder.join("Lab write-up 2.md")).unwrap(),
        "second"
    );
}

#[test]
fn a_name_that_cannot_be_a_file_name_is_refused_and_nothing_written() {
    let base = TempDir::new().unwrap();

    for name in ["", "   ", "a/b", ".hidden", "colon: in"] {
        let refused = templates::save(base.path(), name, "body");
        assert!(refused.is_err(), "{name:?} should be refused");
    }

    assert!(names(&base).is_empty());
}

#[test]
fn files_that_are_not_templates_are_passed_over_and_the_rest_listed_by_name() {
    let base = TempDir::new().unwrap();
    let folder = templates_dir(base.path());
    fs::create_dir_all(folder.join("Not a file.md")).unwrap();
    fs::write(folder.join("zebra.md"), "z").unwrap();
    fs::write(folder.join("Apple.md"), "a").unwrap();
    fs::write(folder.join("notes.txt"), "not markdown").unwrap();
    fs::write(folder.join(".hidden.md"), "hidden").unwrap();
    fs::write(folder.join("Broken.md"), [0xff, 0xfe, 0x00]).unwrap();
    let too_big = usize::try_from(MAX_TEMPLATE_BYTES + 1).unwrap();
    fs::write(folder.join("Huge.md"), "x".repeat(too_big)).unwrap();

    assert_eq!(names(&base), ["Apple", "zebra"]);
}

#[test]
fn a_save_leaves_no_temporary_file_behind() {
    let base = TempDir::new().unwrap();

    templates::save(base.path(), "Weekly", "body").unwrap();

    let left: Vec<String> = fs::read_dir(templates_dir(base.path()))
        .unwrap()
        .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
        .collect();
    assert_eq!(left, ["Weekly.md"]);
}
