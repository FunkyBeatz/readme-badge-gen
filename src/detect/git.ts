import { readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { GitHubRemote } from "../types.js";

const GITHUB_REMOTE =
  /^(?:(?:git\+)?(?:https?|ssh|git):\/\/(?:[^@/]+@)?(?:www\.|ssh\.)?github\.com(?::\d+)?\/|(?:[^@/:]+@)?github\.com:)([^/]+)\/([^/]+?)(?:\.git)?\/?$/i;

/**
 * Extract owner/repo from a GitHub remote URL.
 * Supports HTTPS and SSH forms; returns undefined for non-GitHub remotes.
 * Any credentials embedded in the URL are dropped.
 */
export function parseGitHubRemoteUrl(url: string): GitHubRemote | undefined {
  const trimmed = url.trim();
  const match = trimmed.match(GITHUB_REMOTE);
  if (!match) return undefined;
  const owner = match[1]!;
  const repo = match[2]!;
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return undefined;
  return {
    owner,
    repo,
    url: trimmed.replace(/^((?:git\+)?https?:\/\/)[^@/]+@/i, "$1"),
  };
}

function parseRemotes(config: string): Map<string, string> {
  const remotes = new Map<string, string>();
  let section: string | undefined;

  for (const raw of config.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;

    if (line.startsWith("[")) {
      section = line.match(/^\[\s*remote\s+"([^"]+)"\s*\]/i)?.[1];
      continue;
    }

    if (section === undefined || remotes.has(section)) continue;
    const kv = line.match(/^url\s*=\s*(.+)$/i);
    if (kv) remotes.set(section, kv[1]!.trim().replace(/^"(.*)"$/, "$1"));
  }
  return remotes;
}

/**
 * Parse a simple .git/config (INI-like) and return the origin remote URL.
 */
export function parseGitConfigOrigin(config: string): string | undefined {
  return parseRemotes(config).get("origin");
}

async function gitConfigPath(dir: string): Promise<string> {
  const dotGit = join(dir, ".git");
  if ((await stat(dotGit)).isDirectory()) return join(dotGit, "config");

  // Worktrees and submodules use a `.git` file pointing at the real git dir.
  const pointer = (await readFile(dotGit, "utf8")).match(/^gitdir:\s*(.+)$/m)?.[1];
  if (!pointer) throw new Error("Unrecognized .git file");
  const gitDir = resolve(dir, pointer.trim());
  try {
    const common = (await readFile(join(gitDir, "commondir"), "utf8")).trim();
    return join(resolve(gitDir, common), "config");
  } catch {
    return join(gitDir, "config");
  }
}

/** Detect GitHub remote from .git/config, gracefully when missing. */
export async function detectGitHubRemote(
  dir: string
): Promise<GitHubRemote | undefined> {
  try {
    const remotes = parseRemotes(await readFile(await gitConfigPath(dir), "utf8"));
    const origin = remotes.get("origin");
    if (origin) return parseGitHubRemoteUrl(origin);
    for (const url of remotes.values()) {
      const remote = parseGitHubRemoteUrl(url);
      if (remote) return remote;
    }
    return undefined;
  } catch {
    // Not a git repo or unreadable — treat as no remote
    return undefined;
  }
}
