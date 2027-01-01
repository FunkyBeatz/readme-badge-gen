import { resolve } from "node:path";
import type { BadgeKind, CliOptions } from "./types.js";
import { isStylePreset } from "./badges/styles.js";

const BADGE_KINDS: BadgeKind[] = [
  "license",
  "version",
  "build",
  "language",
  "bundle-size",
];

export function isBadgeKind(value: string): value is BadgeKind {
  return (BADGE_KINDS as string[]).includes(value);
}

export function parseBadgeList(raw: string): BadgeKind[] {
  const parts = raw
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) throw new Error("Expected at least one badge kind");
  const kinds: BadgeKind[] = [];
  for (const part of parts) {
    if (!isBadgeKind(part)) {
      throw new Error(
        `Unknown badge kind "${part}". Expected one of: ${BADGE_KINDS.join(", ")}`
      );
    }
    kinds.push(part);
  }
  return kinds;
}

export const HELP_TEXT = `readme-badge-gen - zero-config Shields.io README badges

Usage:
  npx github:FunkyBeatz/readme-badge-gen [options]

Options:
  --dir <path>           Project directory (default: current working directory)
  --style <preset>       Badge style: flat (default), for-the-badge, minimal
  --only <list>          Comma-separated badge kinds to include
  --exclude <list>       Comma-separated badge kinds to exclude
  --dry-run              Preview output without writing files
  --inject, --write      Inject/update badges in README.md (idempotent)
  --readme <path>        README path for --inject (default: README.md)
  --help, -h             Show this help
  --version, -v          Show version

Badge kinds:
  license, version, build, language, bundle-size

Notes:
  Node packages with "private": true skip npm version and bundle-size badges.
  Use --exclude bundle-size (and drop npm version lines) for unpublished public packages.

Examples:
  npx github:FunkyBeatz/readme-badge-gen
  npx github:FunkyBeatz/readme-badge-gen --style for-the-badge
  npx github:FunkyBeatz/readme-badge-gen --dry-run --inject
  npx github:FunkyBeatz/readme-badge-gen --inject --only license,version,build
  npx github:FunkyBeatz/readme-badge-gen --dir ./packages/cli --exclude bundle-size
`;

function takeValue(
  args: string[],
  index: number,
  flag: string
): { value: string; nextIndex: number } {
  const next = args[index + 1];
  if (!next || next.startsWith("-")) {
    throw new Error(`Missing value for ${flag}`);
  }
  return { value: next, nextIndex: index + 1 };
}

/** Parse CLI argv into options. Throws on invalid input. */
export function parseArgs(
  argv: string[],
  cwd: string = process.cwd()
): CliOptions {
  const options: CliOptions = {
    dir: cwd,
    style: "flat",
    dryRun: false,
    inject: false,
    readme: "README.md",
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;

    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--version" || arg === "-v") {
      options.version = true;
      continue;
    }
    if (arg === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (arg === "--inject" || arg === "--write") {
      options.inject = true;
      continue;
    }
    if (arg === "--dir") {
      const { value, nextIndex } = takeValue(argv, i, "--dir");
      options.dir = resolve(cwd, value);
      i = nextIndex;
      continue;
    }
    if (arg.startsWith("--dir=")) {
      options.dir = resolve(cwd, arg.slice("--dir=".length));
      continue;
    }
    if (arg === "--style") {
      const { value, nextIndex } = takeValue(argv, i, "--style");
      if (!isStylePreset(value)) {
        throw new Error(
          `Unknown style "${value}". Expected: flat, for-the-badge, minimal`
        );
      }
      options.style = value;
      i = nextIndex;
      continue;
    }
    if (arg.startsWith("--style=")) {
      const value = arg.slice("--style=".length);
      if (!isStylePreset(value)) {
        throw new Error(
          `Unknown style "${value}". Expected: flat, for-the-badge, minimal`
        );
      }
      options.style = value;
      continue;
    }
    if (arg === "--only") {
      const { value, nextIndex } = takeValue(argv, i, "--only");
      options.only = parseBadgeList(value);
      i = nextIndex;
      continue;
    }
    if (arg.startsWith("--only=")) {
      options.only = parseBadgeList(arg.slice("--only=".length));
      continue;
    }
    if (arg === "--exclude") {
      const { value, nextIndex } = takeValue(argv, i, "--exclude");
      options.exclude = parseBadgeList(value);
      i = nextIndex;
      continue;
    }
    if (arg.startsWith("--exclude=")) {
      options.exclude = parseBadgeList(arg.slice("--exclude=".length));
      continue;
    }
    if (arg === "--readme") {
      const { value, nextIndex } = takeValue(argv, i, "--readme");
      options.readme = value;
      i = nextIndex;
      continue;
    }
    if (arg.startsWith("--readme=")) {
      options.readme = arg.slice("--readme=".length);
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return options;
}
