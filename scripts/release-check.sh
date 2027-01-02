#!/bin/sh
# Checks a release tag against the repository, and prints that version's release notes.
#
#   scripts/release-check.sh v0.1.0 > notes.md
#
# Used by .github/workflows/release.yml before anything is built, and safe to run locally.
# A release is refused, with a sentence saying what to fix, unless:
#   - the tag is v<major>.<minor>.<patch>;
#   - Cargo.toml, package.json and tauri.conf.json all carry that version, so the app's
#     About, its file names and the tag can never disagree;
#   - CHANGELOG.md has a dated entry for it, "## [0.1.0] - 2027-01-02", whose text
#     becomes the release's notes.
set -eu

tag="${1:-}"
version="${tag#v}"

fail() {
    echo "release-check: $1" >&2
    exit 1
}

case "$tag" in
    v[0-9]*.[0-9]*.[0-9]*) ;;
    *) fail "the tag \"$tag\" is not a version tag. Tag releases as v<major>.<minor>.<patch>, for example v0.1.0." ;;
esac

root=$(cd "$(dirname "$0")/.." && pwd)

# Each manifest's own version line, read without a JSON or TOML tool so this needs nothing
# installed. Each pattern matches the first such line, which is the package's own.
cargo=$(sed -n 's/^version = "\(.*\)"$/\1/p' "$root/Cargo.toml" | head -n 1)
npm=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$root/package.json" | head -n 1)
tauri=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$root/crates/src-tauri/tauri.conf.json" | head -n 1)

for pair in "Cargo.toml:$cargo" "package.json:$npm" "crates/src-tauri/tauri.conf.json:$tauri"; do
    file="${pair%%:*}"
    found="${pair#*:}"
    if [ "$found" != "$version" ]; then
        fail "$file says version \"$found\", but the tag is $tag. Set every manifest to $version, commit, and tag again."
    fi
done

# The entry's heading, then everything up to the next version's heading.
notes=$(awk -v heading="## [$version] - " '
    index($0, heading) == 1 { found = 1; next }
    found && /^## \[/ { exit }
    found { print }
' "$root/CHANGELOG.md")

if ! grep -Eq "^## \[$version\] - [0-9]{4}-[0-9]{2}-[0-9]{2}$" "$root/CHANGELOG.md"; then
    fail "CHANGELOG.md has no dated entry for $version. Rename \"## [Unreleased]\" to \"## [$version] - $(date +%Y-%m-%d)\", or add one, and commit it."
fi
if [ -z "$(printf '%s' "$notes" | tr -d '[:space:]')" ]; then
    fail "the CHANGELOG.md entry for $version is empty. Say what changed, for the people downloading it."
fi

printf '%s\n' "$notes"
