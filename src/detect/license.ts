import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { constants } from "node:fs";

const LICENSE_FILES = [
  "LICENSE",
  "LICENSE.md",
  "LICENSE.txt",
  "LICENCE",
  "LICENCE.md",
  "LICENCE.txt",
  "COPYING",
];

const SPDX_PATTERNS: Array<{ spdx: string; pattern: RegExp }> = [
  { spdx: "MIT", pattern: /\bMIT License\b/i },
  { spdx: "Apache-2.0", pattern: /\bApache License\b.*\bVersion 2\.0\b/is },
  { spdx: "BSD-3-Clause", pattern: /\bBSD 3-Clause\b/i },
  { spdx: "BSD-2-Clause", pattern: /\bBSD 2-Clause\b/i },
  { spdx: "GPL-3.0", pattern: /\bGNU GENERAL PUBLIC LICENSE\b.*\bVersion 3\b/is },
  { spdx: "GPL-2.0", pattern: /\bGNU GENERAL PUBLIC LICENSE\b.*\bVersion 2\b/is },
  { spdx: "MPL-2.0", pattern: /\bMozilla Public License\b.*\b2\.0\b/is },
  { spdx: "ISC", pattern: /\bISC License\b/i },
  { spdx: "Unlicense", pattern: /\bThis is free and unencumbered software\b/i },
];

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

/** Infer SPDX id from a LICENSE file body when present. */
export function inferLicenseFromText(text: string): string | undefined {
  for (const { spdx, pattern } of SPDX_PATTERNS) {
    if (pattern.test(text)) return spdx;
  }
  return undefined;
}

/**
 * Resolve license from manifest fields first, then LICENSE file contents.
 */
export async function detectLicense(
  dir: string,
  fromManifest?: string
): Promise<string | undefined> {
  if (fromManifest?.trim()) return fromManifest.trim();

  for (const name of LICENSE_FILES) {
    const path = join(dir, name);
    if (!(await fileExists(path))) continue;
    try {
      const text = await readFile(path, "utf8");
      const inferred = inferLicenseFromText(text);
      if (inferred) return inferred;
    } catch {
      // ignore unreadable files
    }
  }
  return undefined;
}
