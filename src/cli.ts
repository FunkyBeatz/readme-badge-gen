#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { HELP_TEXT, parseArgs } from "./args.js";
import { formatBadgeBlock, generateBadges } from "./badges/generate.js";
import { detectProject } from "./detect/project.js";
import { injectBadgesIntoFile } from "./inject.js";

async function readPackageVersion(): Promise<string> {
  // dist/src/cli.js -> package.json at the package root
  const raw = await readFile(new URL("../../package.json", import.meta.url), "utf8");
  return (JSON.parse(raw) as { version: string }).version;
}

async function main(argv: string[]): Promise<number> {
  let options;
  try {
    options = parseArgs(argv);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\nRun readme-badge-gen --help for usage.\n`);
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
      "No badges could be generated for this project. Check manifests, license, git remote, and filters.\n"
    );
    return 1;
  }

  if (options.inject) {
    const readmePath = resolve(options.dir, options.readme);
    const next = await injectBadgesIntoFile(readmePath, block, {
      write: !options.dryRun,
    });
    if (options.dryRun) {
      process.stderr.write(`Dry run: preview of ${readmePath} (no files written)\n`);
      process.stdout.write(next);
      return 0;
    }
    process.stdout.write(
      `Updated ${readmePath} with ${badges.length} badge${badges.length === 1 ? "" : "s"}.\n`
    );
    return 0;
  }

  if (options.dryRun) {
    process.stderr.write("Dry run: badge preview (no files written)\n");
  }
  process.stdout.write(`${block}\n`);
  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Error: ${message}\n`);
  process.exitCode = 1;
}
