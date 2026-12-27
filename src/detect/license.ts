import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const LICENSE_FILE = /^(licen[cs]e|copying|unlicense)([-._].*)?$/i;

const SPDX_PATTERNS: Array<{ spdx: string; pattern: RegExp }> = [
  { spdx: "AGPL-3.0", pattern: /GNU AFFERO GENERAL PUBLIC LICENSE/i },
  { spdx: "LGPL-3.0", pattern: /GNU LESSER GENERAL PUBLIC LICENSE\s+Version 3/i },
  { spdx: "LGPL-2.1", pattern: /GNU LESSER GENERAL PUBLIC LICENSE\s+Version 2\.1/i },
  { spdx: "GPL-3.0", pattern: /GNU GENERAL PUBLIC LICENSE\s+Version 3/i },
  { spdx: "GPL-2.0", pattern: /GNU GENERAL PUBLIC LICENSE\s+Version 2/i },
  { spdx: "MPL-2.0", pattern: /Mozilla Public License,? (?:Version |v\. ?)2\.0/i },
  { spdx: "Apache-2.0", pattern: /Apache License,?\s+Version 2\.0/i },
  { spdx: "BSL-1.0", pattern: /Boost Software License/i },
  { spdx: "Unlicense", pattern: /This is free and unencumbered software/i },
  { spdx: "ISC", pattern: /\bISC License\b|Permission to use, copy, modify, and\/or distribute this software for any purpose/i },
  { spdx: "MIT", pattern: /\bMIT License\b|Permission is hereby granted, free of charge/i },
  { spdx: "BSD-3-Clause", pattern: /BSD 3-Clause|Neither the name of/i },
  { spdx: "BSD-2-Clause", pattern: /BSD 2-Clause|Redistribution and use in source and binary forms/i },
];

/** Infer SPDX id from a LICENSE file body when present. */
export function inferLicenseFromText(text: string): string | undefined {
  const spdx = text.match(/SPDX-License-Identifier:\s*([^\r\n*]+)/i)?.[1]?.trim();
  if (spdx) return spdx;
  // License bodies cross-reference other licenses, so prefer the header.
  const head = text.slice(0, 1500);
  for (const { spdx: id, pattern } of SPDX_PATTERNS) {
    if (pattern.test(head)) return id;
  }
  return undefined;
}

/** Find the license file in a project directory, if any. */
export async function findLicenseFile(dir: string): Promise<string | undefined> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && LICENSE_FILE.test(e.name))
      .map((e) => e.name)
      .sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
  } catch {
    return undefined;
  }
}

/**
 * Resolve license from manifest fields first, then LICENSE file contents.
 */
export async function detectLicense(
  dir: string,
  fromManifest?: string
): Promise<string | undefined> {
  const manifest = fromManifest?.trim();
  if (manifest && !/^SEE LICENSE IN /i.test(manifest)) {
    return manifest === "UNLICENSED" ? undefined : manifest;
  }

  const referenced = manifest?.replace(/^SEE LICENSE IN /i, "");
  const file = referenced ?? (await findLicenseFile(dir));
  if (!file) return undefined;
  try {
    return inferLicenseFromText(await readFile(join(dir, file), "utf8"));
  } catch {
    return undefined;
  }
}
