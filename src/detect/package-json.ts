import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { NodeManifest } from "../types.js";

interface PackageJsonShape {
  name?: string;
  version?: string;
  license?: string | { type?: string };
  private?: boolean;
  types?: string;
  typings?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

function hasTypeScript(pkg: PackageJsonShape): boolean {
  if (pkg.types || pkg.typings) return true;
  const deps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  };
  return Boolean(deps["typescript"] || deps["@types/node"]);
}

function normalizeLicense(
  license: PackageJsonShape["license"]
): string | undefined {
  if (!license) return undefined;
  if (typeof license === "string") return license;
  if (typeof license.type === "string") return license.type;
  return undefined;
}

/** Load and normalize package.json from a project directory. */
export async function detectPackageJson(
  dir: string
): Promise<NodeManifest | undefined> {
  try {
    const raw = await readFile(join(dir, "package.json"), "utf8");
    const pkg = JSON.parse(raw) as PackageJsonShape;
    return {
      name: pkg.name,
      version: pkg.version,
      license: normalizeLicense(pkg.license),
      private: pkg.private === true,
      typescript: hasTypeScript(pkg),
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return undefined;
    throw err;
  }
}
