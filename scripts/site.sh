#!/bin/sh
# Assembles Nexus's website into a folder, ready to publish or to open locally:
#
#   scripts/site.sh <folder>
#
# The site's own files are in website/; its fonts, icon and screenshots are the app's and
# the README's, copied in here rather than kept twice in git. The Pages workflow publishes
# exactly what this makes, so a local preview is what goes live.
set -eu

out="${1:-}"
if [ -z "$out" ]; then
    echo "site.sh: say where to put the site, for example: scripts/site.sh ../nexus-site" >&2
    exit 1
fi
if [ -e "$out" ] && [ -n "$(ls -A "$out")" ]; then
    echo "site.sh: \"$out\" already has files in it. Choose an empty or new folder." >&2
    exit 1
fi

root=$(cd "$(dirname "$0")/.." && pwd)

mkdir -p "$out/fonts" "$out/screenshots"
cp "$root/website/index.html" "$root/website/style.css" "$out/"
cp "$root/src/ui/fonts.css" "$out/fonts.css"
cp "$root"/src/ui/fonts/*.woff2 "$out/fonts/"
cp "$root"/docs/screenshots/*.jpg "$out/screenshots/"
cp "$root/crates/src-tauri/icons/128x128@2x.png" "$out/icon.png"

echo "The site is in $out. Open $out/index.html to see it."
