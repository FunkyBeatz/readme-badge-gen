import { resolve } from "node:path";
import type { Ecosystem, ProjectInfo } from "../types.js";
import { detectCargo } from "./cargo.js";
import { detectGitHubRemote } from "./git.js";
import { detectLicense } from "./license.js";
import { detectPackageJson } from "./package-json.js";
import { detectPyProject } from "./pyproject.js";
import { detectWorkflows } from "./workflows.js";

function pickEcosystem(
  node: Awaited<ReturnType<typeof detectPackageJson>>,
  cargo: Awaited<ReturnType<typeof detectCargo>>,
  pyproject: Awaited<ReturnType<typeof detectPyProject>>
): Ecosystem {
  // Prefer the manifest that exists in the cwd; if several, prefer Node then Rust then Python.
  if (node) return "node";
  if (cargo) return "rust";
  if (pyproject) return "python";
  return "unknown";
}

function pickLanguage(
  ecosystem: Ecosystem,
  node?: Awaited<ReturnType<typeof detectPackageJson>>
): string | undefined {
  if (ecosystem === "rust") return "Rust";
  if (ecosystem === "python") return "Python";
  if (ecosystem === "node") {
    if (node?.typescript) return "TypeScript";
    return "JavaScript";
  }
  return undefined;
}

/** Detect project metadata from a directory. */
export async function detectProject(dir: string): Promise<ProjectInfo> {
  const resolved = resolve(dir);
  const [node, cargo, pyproject, github, workflows] = await Promise.all([
    detectPackageJson(resolved),
    detectCargo(resolved),
    detectPyProject(resolved),
    detectGitHubRemote(resolved),
    detectWorkflows(resolved),
  ]);

  const ecosystem = pickEcosystem(node, cargo, pyproject);
  const language = pickLanguage(ecosystem, node);

  const name =
    (ecosystem === "node" ? node?.name : undefined) ??
    (ecosystem === "rust" ? cargo?.name : undefined) ??
    (ecosystem === "python" ? pyproject?.name : undefined) ??
    node?.name ??
    cargo?.name ??
    pyproject?.name;

  const version =
    (ecosystem === "node" ? node?.version : undefined) ??
    (ecosystem === "rust" ? cargo?.version : undefined) ??
    (ecosystem === "python" ? pyproject?.version : undefined) ??
    node?.version ??
    cargo?.version ??
    pyproject?.version;

  const licenseFromManifest =
    node?.license ?? cargo?.license ?? pyproject?.license;
  const license = await detectLicense(resolved, licenseFromManifest);

  return {
    dir: resolved,
    ecosystem,
    name,
    version,
    license,
    language,
    github,
    workflows,
    node,
    cargo,
    pyproject,
  };
}
