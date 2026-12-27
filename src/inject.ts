import { readFile, writeFile } from "node:fs/promises";

export const MARKER_START = "<!-- readme-badge-gen:start -->";
export const MARKER_END = "<!-- readme-badge-gen:end -->";

const START_LINE = /^ {0,3}<!--\s*readme-badge-gen:start\s*-->[ \t]*$/;
const END_LINE = /^ {0,3}<!--\s*readme-badge-gen:end\s*-->[ \t]*$/;

const UNPAIRED_START =
  `Found unpaired ${MARKER_START} in README. Add a matching ${MARKER_END} on its own line (outside code fences), or remove the orphan marker.`;
const UNPAIRED_END =
  `Found unpaired ${MARKER_END} in README. Add a matching ${MARKER_START} before it on its own line (outside code fences), or remove the orphan marker.`;

interface Line {
  text: string;
  start: number;
  end: number;
  fenced: boolean;
}

/** Split Markdown into lines, flagging those inside fenced code blocks. */
function scanLines(source: string): Line[] {
  const lines: Line[] = [];
  let fence: string | undefined;
  let offset = 0;
  for (const raw of source.split("\n")) {
    const text = raw.replace(/\r$/, "");
    const start = offset;
    offset += raw.length + 1;
    const marker = text.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    let fenced = fence !== undefined;
    if (marker) {
      const run = marker[1]!;
      if (!fence) {
        if (!(run[0] === "`" && marker[2]!.includes("`"))) {
          fence = run;
          fenced = true;
        }
      } else if (run[0] === fence[0] && run.length >= fence.length && !marker[2]!.trim()) {
        fence = undefined;
      }
    }
    lines.push({ text, start, end: start + text.length, fenced });
  }
  return lines;
}

/**
 * Find the first whole-line marker block outside fenced code blocks.
 * Throws if markers are unpaired or appear out of order outside fences.
 */
export function findInjectableMarkerBlock(
  readmeContents: string
): { start: number; end: number; match: string } | undefined {
  let open: Line | undefined;
  for (const line of scanLines(readmeContents)) {
    if (line.fenced) continue;
    if (START_LINE.test(line.text)) {
      if (open) throw new Error(UNPAIRED_START);
      open = line;
    } else if (END_LINE.test(line.text)) {
      if (!open) throw new Error(UNPAIRED_END);
      return {
        start: open.start,
        end: line.end,
        match: readmeContents.slice(open.start, line.end),
      };
    }
  }
  if (open) throw new Error(UNPAIRED_START);
  return undefined;
}

/**
 * Inject or replace the badge block in README contents.
 * Inserts below the first `# ` heading when markers are absent.
 * Only whole-line marker pairs count; fenced code examples are ignored.
 * Unpaired markers outside fences throw a clear error.
 */
export function injectBadges(readmeContents: string, badgeMarkdown: string): string {
  const eol = readmeContents.includes("\r\n") ? "\r\n" : "\n";
  const body = badgeMarkdown.trim().replace(/\r?\n/g, eol);
  const block = [MARKER_START, ...(body ? [body] : []), MARKER_END].join(eol);

  const existing = findInjectableMarkerBlock(readmeContents);
  if (existing) {
    return readmeContents.slice(0, existing.start) + block + readmeContents.slice(existing.end);
  }

  const lines = scanLines(readmeContents);
  const headingIndex = lines.findIndex((l) => !l.fenced && /^ {0,3}#[ \t]+\S/.test(l.text));

  if (headingIndex === -1) {
    const rest = readmeContents.replace(/^(?:[ \t]*\r?\n)+/, "");
    return rest ? `${block}${eol}${eol}${rest}` : `${block}${eol}`;
  }

  const heading = lines[headingIndex]!;
  let next = headingIndex + 1;
  while (next < lines.length && lines[next]!.text.trim() === "") next++;

  const before = readmeContents.slice(0, heading.end);
  if (next >= lines.length) return `${before}${eol}${eol}${block}${eol}`;
  return `${before}${eol}${eol}${block}${eol}${eol}${readmeContents.slice(lines[next]!.start)}`;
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
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }

  const next = injectBadges(existing, badgeMarkdown);
  if (options.write && next !== existing) {
    await writeFile(readmePath, next, "utf8");
  }
  return next;
}
