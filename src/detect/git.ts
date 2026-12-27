import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { GitHubRemote } from "../types.js";

/**
 * Extract owner/repo from a GitHub remote URL.
 * Supports HTTPS and SSH forms; returns undefined for non-GitHub remotes.
 */
export function parseGitHubRemoteUrl(url: string): GitHubRemote | undefined {
  const cleaned = url.trim().replace(/\.git$/i, "");

  // https://github.com/owner/repo
  // https://www.github.com/owner/repo
  // git+https://github.com/owner/repo
  let match = cleaned.match(
    /^(?:git\+)?https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/]+?)\/?$/i
  );
  if (match) {
    return { owner: match[1]!, repo: match[2]!, url };
  }

  // git@github.com:owner/repo
  match = cleaned.match(/^git@github\.com:([^/]+)\/([^/]+?)\/?$/i);
  if (match) {
    return { owner: match[1]!, repo: match[2]!, url };
  }

  // ssh://git@github.com/owner/repo
  match = cleaned.match(/^ssh:\/\/git@github\.com\/([^/]+)\/([^/]+?)\/?$/i);
  if (match) {
    return { owner: match[1]!, repo: match[2]!, url };
  }

  return undefined;
}

/**
 * Parse a simple .git/config (INI-like) and return the origin remote URL.
 */
export function parseGitConfigOrigin(config: string): string | undefined {
  const lines = config.replace(/\r\n/g, "\n").split("\n");
  let inOrigin = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;

    const section = line.match(/^\[(.+)\]$/);
    if (section) {
      const name = section[1]!.trim().toLowerCase();
      // [remote "origin"]
      inOrigin = /^remote\s+"origin"$/.test(name);
      continue;
    }

    if (!inOrigin) continue;
    const kv = line.match(/^url\s*=\s*(.+)$/i);
    if (kv) return kv[1]!.trim();
  }

  return undefined;
}

/** Detect GitHub remote from .git/config, gracefully when missing. */
export async function detectGitHubRemote(
  dir: string
): Promise<GitHubRemote | undefined> {
  try {
    const config = await readFile(join(dir, ".git", "config"), "utf8");
    const origin = parseGitConfigOrigin(config);
    if (!origin) return undefined;
    return parseGitHubRemoteUrl(origin);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return undefined;
    // Not a git repo or unreadable — treat as no remote
    return undefined;
  }
}
