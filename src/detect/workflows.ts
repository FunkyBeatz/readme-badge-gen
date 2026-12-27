import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { WorkflowInfo } from "../types.js";

function extractWorkflowName(source: string): string | undefined {
  const match = source.match(/^name:[ \t]*(.+?)[ \t]*$/m);
  return match?.[1]
    ?.replace(/\s+#.*$/, "")
    .replace(/^(["'])(.*)\1$/, "$2")
    .trim();
}

/** Detect GitHub Actions workflows under .github/workflows. */
export async function detectWorkflows(dir: string): Promise<WorkflowInfo[]> {
  const workflowsDir = join(dir, ".github", "workflows");
  let entries: string[];
  try {
    entries = await readdir(workflowsDir);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return [];
    throw err;
  }

  const workflows: WorkflowInfo[] = [];
  for (const fileName of entries.sort()) {
    if (!/\.ya?ml$/i.test(fileName)) continue;
    try {
      const source = await readFile(join(workflowsDir, fileName), "utf8");
      workflows.push({
        fileName,
        name: extractWorkflowName(source),
      });
    } catch {
      workflows.push({ fileName });
    }
  }
  return workflows;
}
