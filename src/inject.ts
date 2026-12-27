import { readFile, writeFile } from "node:fs/promises";

export const MARKER_START = "<!-- readme-badge-gen:start -->";
export const MARKER_END = "<!-- readme-badge-gen:end -->";

/** Match only whole-line marker pairs (docs / inline mentions are ignored). */
const MARKER_BLOCK =
  /^<!--\s*readme-badge-gen:start\s*-->[ \t]*\r?\n[\s\S]*?\r?\n<!--\s*readme-badge-gen:end\s*-->[ \t]*$/gm;

/** Ranges covered by fenced Markdown code blocks (``` / ~~~). */
function codeFenceRanges(source: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  const fence = /^([`~]{3,}).*$/gm;
  let open: RegExpExecArray | null = null;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(source)) !== null) {
    if (!open) {
      open = match;
      continue;
    }
    const openFence = open[1]!;
    const closeFence = match[1]!;
    if (
      closeFence[0] === openFence[0] &&
      closeFence.length >= openFence.length
    ) {
      ranges.push({ start: open.index, end: match.index + match[0].length });
      open = null;
    }
  }
  return ranges;
}

function inRanges(
  index: number,
  ranges: Array<{ start: number; end: number }>
): boolean {
  return ranges.some((r) => index >= r.start && index < r.end);
}

/** Find the first whole-line marker block outside fenced code blocks. */
export function findInjectableMarkerBlock(
  readmeContents: string
): { start: number; end: number; match: string } | undefined {
  const fences = codeFenceRanges(readmeContents);
  MARKER_BLOCK.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = MARKER_BLOCK.exec(readmeContents)) !== null) {
    if (!inRanges(match.index, fences)) {
      return {
        start: match.index,
        end: match.index + match[0].length,
        match: match[0],
      };
    }
  }
  return undefined;
}

function wrapBadges(badgeMarkdown: string): string {
  const body = badgeMarkdown.trim();
  return `${MARKER_START}\n${body}\n${MARKER_END}`;
}

/**
 * Inject or replace the badge block in README contents.
 * Inserts below the first `# ` heading when markers are absent.
 * Only whole-line marker pairs count; fenced code examples are ignored.
 */
export function injectBadges(
  readmeContents: string,
  badgeMarkdown: string
): string {
  const block = wrapBadges(badgeMarkdown);
  const existing = findInjectableMarkerBlock(readmeContents);

  if (existing) {
    return (
      readmeContents.slice(0, existing.start) +
      block +
      readmeContents.slice(existing.end)
    );
  }

  const lines = readmeContents.replace(/\r\n/g, "\n").split("\n");
  const headingIndex = lines.findIndex((line) => /^#\s+/.test(line));

  if (headingIndex === -1) {
    const prefix = readmeContents.trimEnd();
    return prefix ? `${prefix}\n\n${block}\n` : `${block}\n`;
  }

  const before = lines.slice(0, headingIndex + 1);
  const after = lines.slice(headingIndex + 1);

  while (after.length > 0 && after[0]!.trim() === "") {
    after.shift();
  }

  return [...before, "", block, "", ...after].join("\n");
}

/** Read README, inject badges, optionally write back. Returns new contents. */
export async function injectBadgesIntoFile(
  readmePath: string,
  badgeMarkdown: string,
  options: { write: boolean } = { write: true }
): Promise<string> {
  let existing = "";
  try {
    existing = await readFile(readmePath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw err;
  }

  const next = injectBadges(existing, badgeMarkdown);
  if (options.write) {
    await writeFile(readmePath, next, "utf8");
  }
  return next;
}
