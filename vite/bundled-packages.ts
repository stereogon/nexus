/**
 * Lists the npm packages the built window actually contains (2027-01-02), for
 * `THIRD_PARTY_NOTICES.md`.
 *
 * Which packages ship is a fact about the bundle, not about `package.json`: Vite includes
 * whatever the code imports, whichever list a package is declared in (`@tauri-apps/api` is
 * a dev dependency and ships), and leaves out what is declared but never imported. So the
 * list is taken from the modules Rollup put in the bundle, and written beside the build as
 * `dist/bundled-packages.json`, which `scripts/notices.mjs` reads.
 */
import { readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { Plugin } from "vite";
import { z } from "zod";

export interface BundledPackage {
  readonly name: string;
  readonly version: string;
  /** The package's folder, relative to the project: where its licence file is. */
  readonly folder: string;
}

export const BUNDLED_PACKAGES_FILE = "bundled-packages.json";

/** The two fields of a package's manifest this needs; a manifest without them fails the build. */
const Manifest = z.object({ name: z.string(), version: z.string() });

/** The package folder a module came from: the last `node_modules/<name>` or `<@scope/name>` in its path. */
function packageFolderOf(id: string): string | null {
  const path = id.split("?")[0] ?? id;
  const marker = `${sep}node_modules${sep}`;
  const at = path.lastIndexOf(marker);
  if (at === -1) {
    return null;
  }
  const rest = path.slice(at + marker.length).split(sep);
  const [first, second] = rest;
  if (first === undefined) {
    return null;
  }
  const name = first.startsWith("@") && second !== undefined ? `${first}${sep}${second}` : first;

  return path.slice(0, at + marker.length) + name;
}

export function bundledPackages(): Plugin {
  return {
    name: "nexus-bundled-packages",
    apply: "build",
    generateBundle() {
      const folders = new Set<string>();
      for (const id of this.getModuleIds()) {
        const folder = packageFolderOf(id);
        if (folder !== null) {
          folders.add(folder);
        }
      }

      const packages: BundledPackage[] = [...folders].map((folder) => {
        const { name, version } = Manifest.parse(JSON.parse(readFileSync(join(folder, "package.json"), "utf8")));

        return { name, version, folder: relative(process.cwd(), folder).split(sep).join("/") };
      });
      packages.sort((left, right) => left.name.localeCompare(right.name) || left.version.localeCompare(right.version));

      this.emitFile({ type: "asset", fileName: BUNDLED_PACKAGES_FILE, source: `${JSON.stringify(packages, null, 2)}\n` });
    },
  };
}
