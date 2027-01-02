#!/usr/bin/env node
/**
 * Writes THIRD_PARTY_NOTICES.md: the licence of everything Nexus.app contains that other
 * people wrote (2027-01-02).
 *
 *   npm run build && node scripts/notices.mjs           write it
 *   npm run build && node scripts/notices.mjs --check   fail if it is out of date
 *
 * A release is a copy of every bundled font, crate and package, and their licences ask
 * that their notices travel with it (CLAUDE.md, the 2027-01-02 scope amendment). Three
 * parts, each from the source of truth for what ships:
 *   - the fonts in src/ui/fonts, with the OFL texts Google Fonts publishes (licences/fonts);
 *   - the Rust crates in the app, from `cargo about` (licences/about.toml says which);
 *   - the npm packages in the window's bundle, from dist/bundled-packages.json, which the
 *     build writes from the modules actually bundled (vite/bundled-packages.ts).
 * A package under a licence not listed below fails, so a new one is looked at, not waved in.
 * Needs cargo-about: `cargo install cargo-about --locked --features cli --version 0.9.3`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "THIRD_PARTY_NOTICES.md");
const BUNDLED = join(ROOT, "dist", "bundled-packages.json");

/** The licences Nexus takes, best first: where a package offers a choice, the first it offers. */
const PREFERENCE = ["MIT", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "Zlib", "MPL-2.0", "EPL-2.0", "CC0-1.0", "MIT-0", "Unlicense"];

/** Licences that ask for the source to be findable; each such component says where it is. */
const SOURCE_NOTED = new Set(["MPL-2.0", "EPL-2.0"]);

/** Packages whose manifest names no licence, with the one their own licence file states. */
const DECLARED_BY_FILE = { khroma: "MIT" };

/** The five families bundled in src/ui/fonts, and their OFL files in licences/fonts. */
const FONTS = [
  ["Bricolage Grotesque", "bricolagegrotesque.txt"],
  ["IBM Plex Sans", "ibmplexsans.txt"],
  ["IBM Plex Mono", "ibmplexmono.txt"],
  ["Literata", "literata.txt"],
  ["Recursive", "recursive.txt"],
];

function fail(message) {
  console.error(`notices: ${message}`);
  process.exit(1);
}

/** `(MPL-2.0 OR Apache-2.0)` → the one Nexus takes; null if none is acceptable. */
function chosen(expression) {
  const offered = expression.replace(/[()]/g, "").split(/\s+OR\s+/).map((part) => part.trim());
  if (offered.some((part) => /\sAND\s|\sWITH\s/.test(part))) {
    return null;
  }
  return PREFERENCE.find((licence) => offered.includes(licence)) ?? null;
}

/** A licence text in a fence no text can close early. */
function fenced(text) {
  return `\`\`\`\`text\n${text.trim()}\n\`\`\`\`\n`;
}

/** The folder's NOTICE file, which Apache-2.0 requires to travel with a copy, if it has one. */
function noticeIn(folder) {
  const name = readdirSync(folder).find((entry) => /^notice(\.|$)/i.test(entry));
  return name === undefined ? null : readFileSync(join(folder, name), "utf8");
}

function repositoryOf(manifest) {
  const repository = typeof manifest.repository === "string" ? manifest.repository : manifest.repository?.url;
  return typeof repository === "string" ? repository.replace(/^git\+/, "").replace(/\.git$/, "") : null;
}

function fontsPart() {
  let part = "## Fonts\n\nBundled in the app, unchanged from the files Google Fonts serves.\n\n";
  for (const [family, file] of FONTS) {
    const path = join(ROOT, "licences", "fonts", file);
    if (!existsSync(path)) {
      fail(`licences/fonts/${file} is missing; it is ${family}'s OFL from github.com/google/fonts.`);
    }
    part += `### ${family}\n\nSIL Open Font License 1.1.\n\n${fenced(readFileSync(path, "utf8"))}\n`;
  }
  return part;
}

function rustPart() {
  let json;
  try {
    json = execFileSync(
      "cargo",
      ["about", "generate", "--format", "json", "-c", "licences/about.toml", "-m", "crates/src-tauri/Cargo.toml"],
      { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 64 * 1024 * 1024 },
    );
  } catch {
    fail("cargo about failed; its message is above. Is it installed? See the top of this script.");
  }
  const about = JSON.parse(json);

  let part = `## Rust crates\n\n${about.crates.length} crates, compiled into the app. Grouped by licence text.\n\n`;
  for (const licence of about.licenses) {
    const users = licence.used_by.map(({ crate }) => crate);
    part += `### ${licence.name}\n\nUsed by: ${users.map((crate) => `${crate.name} ${crate.version}`).join(", ")}.\n\n`;
    if (SOURCE_NOTED.has(licence.id)) {
      part += `Their source is published on crates.io: ${users.map((crate) => `https://crates.io/crates/${crate.name}/${crate.version}`).join(", ")}.\n\n`;
    }
    part += fenced(licence.text);
    for (const crate of users) {
      const notice = noticeIn(dirname(crate.manifest_path));
      if (notice !== null) {
        part += `\n${crate.name}'s NOTICE:\n\n${fenced(notice)}`;
      }
    }
    part += "\n";
  }
  return part;
}

function npmPart() {
  if (!existsSync(BUNDLED)) {
    fail("dist/bundled-packages.json is missing. Run `npm run build` first: the build lists what it bundled.");
  }
  const packages = JSON.parse(readFileSync(BUNDLED, "utf8"));

  let part = `## JavaScript packages\n\n${packages.length} packages, bundled into the app's window.\n\n`;
  for (const { name, version, folder } of packages) {
    const path = join(ROOT, folder);
    const manifest = JSON.parse(readFileSync(join(path, "package.json"), "utf8"));
    const declared = typeof manifest.license === "string" ? manifest.license : DECLARED_BY_FILE[name];
    if (declared === undefined) {
      fail(`${name} ${version} names no licence. Read its licence file, then add it to DECLARED_BY_FILE.`);
    }
    const licence = chosen(declared);
    if (licence === null) {
      fail(`${name} ${version} is under "${declared}", which Nexus has not accepted. Look at it before adding it to PREFERENCE.`);
    }
    const file = readdirSync(path).find((entry) => /^(licen[cs]e|copying)(\.|-|$)/i.test(entry));
    if (file === undefined) {
      fail(`${name} ${version} ships no licence file, so its notice cannot be copied. Find its text and record it.`);
    }

    const offered = declared === licence ? licence : `${licence}, of "${declared}"`;
    part += `### ${name} ${version}\n\n${offered}.`;
    const repository = repositoryOf(manifest);
    if (SOURCE_NOTED.has(licence)) {
      part += ` Its source is published in its npm package, ${name}@${version}${repository === null ? "" : `, and at ${repository}`}.`;
    }
    part += `\n\n${fenced(readFileSync(join(path, file), "utf8"))}`;
    const notice = noticeIn(path);
    if (notice !== null) {
      part += `\n${name}'s NOTICE:\n\n${fenced(notice)}`;
    }
    part += "\n";
  }
  return part;
}

const notices = `# Third-party notices

Nexus includes fonts, libraries and other work by other people. Each keeps its own licence,
and those licences are reproduced here, as they ask. Nexus's own terms are in \`LICENSE\`.

This file is generated by \`scripts/notices.mjs\` from what the app actually contains; do not
edit it by hand. It ships inside Nexus.app, in \`Contents/Resources\`.

${fontsPart()}${rustPart()}${npmPart()}`;

if (process.argv.includes("--check")) {
  const current = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  if (current !== notices) {
    fail("THIRD_PARTY_NOTICES.md is out of date with what the app contains. Run `npm run build && npm run notices`, and commit it.");
  }
  console.log("notices: THIRD_PARTY_NOTICES.md matches what the app contains.");
} else {
  writeFileSync(OUT, notices);
  console.log(`notices: wrote THIRD_PARTY_NOTICES.md (${notices.split("\n").length} lines).`);
}
