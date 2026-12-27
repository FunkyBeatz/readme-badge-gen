import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// Compiled tests live in dist/test; fixtures stay in the source tree at test/fixtures.
const fixturesRoot = join(here, "..", "..", "test", "fixtures");

/** Absolute path to a fixture directory under test/fixtures. */
export function fixture(...parts: string[]): string {
  return join(fixturesRoot, ...parts);
}
