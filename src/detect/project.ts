import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import type { Ecosystem, NodeManifest, ProjectInfo } from "../types.js";
import { detectCargo } from "./cargo.js";
import { detectGitHubRemote } from "./git.js";
import { detectLicense, findLicenseFile } from "./license.js";
import { detectPackageJson } from "./package-json.js";
import { detectPyProject } from "./pyproject.js";
import { detectWorkflows } from "./workflows.js";

function pickLanguage(ecosystem: Ecosystem, node?: NodeManifest): string | undefined {
  if (ecosystem === "rust") return "Rust";
  if (ecosystem === "python") return "Python";
  if (ecosystem === "node") {
    if (node?.typescript) return "TypeScript";
    return node?.nodeEngine ? "Node.js" : "JavaScript";
  }
  return undefined;
}

/** Detect project metadata from a directory. */
export async function detectProject(dir: string): Promise<ProjectInfo> {
  const resolved = resolve(dir);
  const info = await stat(resolved).catch(() => undefined);
  if (!info?.isDirectory()) {
    throw new Error(`Project directory not found: ${resolved}`);
  }

  const [node, cargo, pyproject, github, workflows, licenseFile] = await Promise.all([
    detectPackageJson(resolved),
    detectCargo(resolved),
    detectPyProject(resolved),
    detectGitHubRemote(resolved),
    detectWorkflows(resolved),
    findLicenseFile(resolved),
  ]);

  // A private package.json next to a Rust or Python manifest is usually tooling.
  const toolingOnly = node?.private && (cargo?.name || pyproject?.name);
  const ecosystem: Ecosystem =
    node && !toolingOnly
      ? "node"
      : cargo
        ? "rust"
        : pyproject
          ? "python"
          : "unknown";

  const primary =
    ecosystem === "node" ? node : ecosystem === "rust" ? cargo : pyproject;

  const license = await detectLicense(
    resolved,
    primary?.license ?? node?.license ?? cargo?.license ?? pyproject?.license
  );

  return {
    dir: resolved,
    ecosystem,
    name: primary?.name,
    version: primary?.version,
    license,
    licenseFile,
    language: pickLanguage(ecosystem, node),
    github,
    workflows,
    node,
    cargo,
    pyproject,
  };
}
