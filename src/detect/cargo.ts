import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CargoManifest } from "../types.js";
import { parseToml, tomlString } from "./toml.js";

/** Load and normalize Cargo.toml from a project directory. */
export async function detectCargo(
  dir: string
): Promise<CargoManifest | undefined> {
  try {
    const raw = await readFile(join(dir, "Cargo.toml"), "utf8");
    const toml = parseToml(raw);
    return {
      name: tomlString(toml, "package", "name"),
      version: tomlString(toml, "package", "version"),
      license: tomlString(toml, "package", "license"),
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return undefined;
    throw err;
  }
}
