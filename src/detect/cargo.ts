import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { CargoManifest } from "../types.js";
import { inferLicenseFromText } from "./license.js";
import { parseToml, tomlString, tomlValue, type TomlTable } from "./toml.js";

function field(toml: TomlTable, key: string): string | undefined {
  const value = tomlString(toml, "package", key);
  if (value) return value;
  if (tomlValue(toml, "package", key, "workspace") === true) {
    return tomlString(toml, "workspace", "package", key);
  }
  return undefined;
}

/** Load and normalize Cargo.toml from a project directory. */
export async function detectCargo(
  dir: string
): Promise<CargoManifest | undefined> {
  let raw: string;
  try {
    raw = await readFile(join(dir, "Cargo.toml"), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }

  const toml = parseToml(raw);
  const virtualWorkspace = tomlValue(toml, "package") === undefined;
  let license = virtualWorkspace
    ? tomlString(toml, "workspace", "package", "license")
    : field(toml, "license");

  const licenseFile = field(toml, "license-file");
  if (!license && licenseFile) {
    try {
      license = inferLicenseFromText(await readFile(resolve(dir, licenseFile), "utf8"));
    } catch {
      // fall back to the LICENSE file lookup
    }
  }

  const publish = tomlValue(toml, "package", "publish");
  return {
    name: tomlString(toml, "package", "name"),
    version: virtualWorkspace
      ? tomlString(toml, "workspace", "package", "version")
      : field(toml, "version"),
    license,
    publish: publish !== false && !(Array.isArray(publish) && publish.length === 0),
  };
}
