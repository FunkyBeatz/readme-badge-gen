#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { HELP_TEXT, parseArgs } from "./args.js";
import { formatBadgeBlock, generateBadges } from "./badges/generate.js";
import { detectProject } from "./detect/project.js";
import { injectBadgesIntoFile, MARKER_END, MARKER_START } from "./inject.js";

async function readPackageVersion(): Promise<string> {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    // dist/cli.js -> ../package.json ; also works from src via tsx-like runs
    const candidates = [
      join(here, "..", "package.json"),
      join(here, "..", "..", "package.json"),
    ];
    for (const candidate of candidates) {
      try {
        const raw = await readFile(candidate, "utf8");
        const pkg = JSON.parse(raw) as { version?: string };
        if (pkg.version) return pkg.version;
      } catch {
        // try next
      }
    }
  } catch {
    // fall through
  }
  return "0.0.0";
}

async function main(argv: string[]): Promise<number> {
  let options;
  try {
    options = parseArgs(argv);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\n\n${HELP_TEXT}`);
    return 1;
  }

  if (options.help) {
    process.stdout.write(HELP_TEXT);
    return 0;
  }

  if (options.version) {
    process.stdout.write(`${await readPackageVersion()}\n`);
    return 0;
  }

  const project = await detectProject(options.dir);
  const badges = generateBadges(project, {
    style: options.style,
    only: options.only,
    exclude: options.exclude,
  });
  const block = formatBadgeBlock(badges);

  if (badges.length === 0) {
    process.stderr.write(
      "No badges could be generated for this project. Check manifests, license, and git remote.\n"
    );
  }

  if (options.inject) {
    const readmePath = resolve(options.dir, options.readme);
    if (options.dryRun) {
      const preview = await injectBadgesIntoFile(readmePath, block, {
        write: false,
      });
      process.stdout.write(
        `# Dry run — would write to ${readmePath}\n\n${preview}`
      );
      return 0;
    }

    await injectBadgesIntoFile(readmePath, block, { write: true });
    process.stdout.write(
      `Updated ${readmePath} (${badges.length} badge${badges.length === 1 ? "" : "s"} between ${MARKER_START} … ${MARKER_END})\n`
    );
    return 0;
  }

  if (options.dryRun) {
    process.stdout.write(`# Dry run — badges only (no files written)\n\n`);
  }

  if (block) {
    process.stdout.write(`${block}\n`);
  }
  return 0;
}

const exitCode = await main(process.argv.slice(2));
process.exitCode = exitCode;
