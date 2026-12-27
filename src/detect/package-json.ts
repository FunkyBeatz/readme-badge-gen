import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { NodeManifest } from "../types.js";

interface PackageJsonShape {
  name?: unknown;
  version?: unknown;
  license?: unknown;
  licenses?: unknown;
  private?: unknown;
  types?: unknown;
  typings?: unknown;
  engines?: { node?: unknown };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

async function hasTypeScript(dir: string, pkg: PackageJsonShape): Promise<boolean> {
  if (str(pkg.types) || str(pkg.typings)) return true;
  const deps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  };
  if (deps["typescript"]) return true;
  try {
    await access(join(dir, "tsconfig.json"));
    return true;
  } catch {
    return false;
  }
}

function normalizeLicense(license: unknown): string | undefined {
  if (typeof license === "string") return str(license);
  if (license && typeof license === "object") {
    return str((license as { type?: unknown }).type);
  }
  return undefined;
}

/** Load and normalize package.json from a project directory. */
export async function detectPackageJson(
  dir: string
): Promise<NodeManifest | undefined> {
  let raw: string;
  try {
    raw = await readFile(join(dir, "package.json"), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }

  let pkg: PackageJsonShape;
  try {
    pkg = JSON.parse(raw.replace(/^\uFEFF/, "")) as PackageJsonShape;
  } catch (err) {
    throw new Error(`Invalid package.json: ${(err as Error).message}`);
  }
  if (!pkg || typeof pkg !== "object") {
    throw new Error("Invalid package.json: expected an object");
  }

  const legacy = Array.isArray(pkg.licenses)
    ? pkg.licenses.map(normalizeLicense).filter(Boolean).join(" OR ")
    : undefined;

  return {
    name: str(pkg.name),
    version: str(pkg.version),
    license: normalizeLicense(pkg.license) ?? str(legacy),
    private: pkg.private === true,
    typescript: await hasTypeScript(dir, pkg),
    nodeEngine: Boolean(str(pkg.engines?.node)),
  };
}
