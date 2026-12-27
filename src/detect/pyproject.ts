import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { PyProjectManifest } from "../types.js";
import { inferLicenseFromText } from "./license.js";
import { parseToml, tomlString, tomlValue } from "./toml.js";

const CLASSIFIER_LICENSES: Array<[RegExp, string]> = [
  [/:: MIT License$/, "MIT"],
  [/:: Apache Software License$/, "Apache-2.0"],
  [/:: ISC License/, "ISC"],
  [/:: Mozilla Public License 2\.0/, "MPL-2.0"],
  [/:: The Unlicense/, "Unlicense"],
  [/GNU Affero General Public License v3/, "AGPL-3.0"],
  [/GNU Lesser General Public License v3/, "LGPL-3.0"],
  [/GNU General Public License v3/, "GPL-3.0"],
  [/GNU General Public License v2/, "GPL-2.0"],
];

/** Load and normalize pyproject.toml from a project directory. */
export async function detectPyProject(
  dir: string
): Promise<PyProjectManifest | undefined> {
  let raw: string;
  try {
    raw = await readFile(join(dir, "pyproject.toml"), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }

  const toml = parseToml(raw);
  const classifiersRaw =
    tomlValue(toml, "project", "classifiers") ??
    tomlValue(toml, "tool", "poetry", "classifiers");
  const classifiers = Array.isArray(classifiersRaw)
    ? classifiersRaw.filter((c): c is string => typeof c === "string")
    : [];

  let license =
    tomlString(toml, "project", "license") ??
    tomlString(toml, "tool", "poetry", "license");

  if (license && license.includes("\n")) license = inferLicenseFromText(license);

  const licenseFile = tomlString(toml, "project", "license", "file");
  if (!license && licenseFile) {
    try {
      license = inferLicenseFromText(await readFile(resolve(dir, licenseFile), "utf8"));
    } catch {
      // fall back to the LICENSE file lookup
    }
  }

  if (!license) {
    for (const classifier of classifiers) {
      const hit = CLASSIFIER_LICENSES.find(([re]) => re.test(classifier));
      if (hit) {
        license = hit[1];
        break;
      }
    }
  }

  return {
    name:
      tomlString(toml, "project", "name") ??
      tomlString(toml, "tool", "poetry", "name"),
    version:
      tomlString(toml, "project", "version") ??
      tomlString(toml, "tool", "poetry", "version"),
    license,
    private: classifiers.includes("Private :: Do Not Upload"),
  };
}
