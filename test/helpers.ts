import { mkdir, cp, readFile, writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// Compiled tests live in dist/test; fixtures stay in the source tree at test/fixtures.
const fixturesRoot = join(here, "..", "..", "test", "fixtures");

/** Absolute path to a fixture directory under test/fixtures. */
export function fixture(...parts: string[]): string {
  return join(fixturesRoot, ...parts);
}

/**
 * Copy a fixture into a temp directory, promoting optional `git-config`
 * to `.git/config` (Git cannot track nested `.git` dirs in the repo).
 */
export async function materializeFixture(
  ...parts: string[]
): Promise<string> {
  const source = fixture(...parts);
  const target = await mkdtemp(join(tmpdir(), `rbg-${parts.join("-")}-`));
  await cp(source, target, { recursive: true });

  try {
    const gitConfig = await readFile(join(target, "git-config"), "utf8");
    await mkdir(join(target, ".git"), { recursive: true });
    await writeFile(join(target, ".git", "config"), gitConfig, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") throw err;
  }

  return target;
}
