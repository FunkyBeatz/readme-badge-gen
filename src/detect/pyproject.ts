import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { PyProjectManifest } from "../types.js";
import { parseToml, tomlString } from "./toml.js";

/** Load and normalize pyproject.toml from a project directory. */
export async function detectPyProject(
  dir: string
): Promise<PyProjectManifest | undefined> {
  try {
    const raw = await readFile(join(dir, "pyproject.toml"), "utf8");
    const toml = parseToml(raw);
    const license =
      tomlString(toml, "project", "license") ??
      tomlString(toml, "tool", "poetry", "license") ??
      tomlString(toml, "project", "license", "text");

    return {
      name:
        tomlString(toml, "project", "name") ??
        tomlString(toml, "tool", "poetry", "name"),
      version:
        tomlString(toml, "project", "version") ??
        tomlString(toml, "tool", "poetry", "version"),
      license,
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return undefined;
    throw err;
  }
}
