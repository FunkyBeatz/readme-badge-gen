import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  injectBadges,
  injectBadgesIntoFile,
  MARKER_END,
  MARKER_START,
} from "../src/inject.js";

const BADGES_A = `[![License](https://img.shields.io/badge/License-MIT-blue?style=flat)](https://example.com)
![npm version](https://img.shields.io/npm/v/demo?style=flat)`;

const BADGES_B = `![npm version](https://img.shields.io/npm/v/demo?style=flat)
![CI](https://img.shields.io/github/actions/workflow/status/a/b/ci.yml?style=flat)`;

describe("injectBadges", () => {
  it("inserts below the first H1 when markers are absent", () => {
    const input = `# My Project\n\nHello world.\n`;
    const output = injectBadges(input, BADGES_A);
    assert.ok(output.startsWith("# My Project\n"));
    assert.ok(output.includes(MARKER_START));
    assert.ok(output.includes(MARKER_END));
    assert.ok(output.includes(BADGES_A));
    assert.match(
      output,
      /# My Project\n\n<!-- readme-badge-gen:start -->[\s\S]*<!-- readme-badge-gen:end -->\n\nHello world\./
    );
  });

  it("idempotently updates an existing marker block", () => {
    const first = injectBadges("# Title\n\nBody\n", BADGES_A);
    const second = injectBadges(first, BADGES_B);
    assert.equal(
      (second.match(/<!-- readme-badge-gen:start -->/g) ?? []).length,
      1
    );
    assert.ok(second.includes(BADGES_B));
    assert.ok(!second.includes("License-MIT"));
    assert.ok(second.includes("Body"));
  });

  it("prepends when there is no heading", () => {
    const output = injectBadges("Just text.\n", BADGES_A);
    assert.ok(output.includes(MARKER_START));
    assert.ok(output.includes("Just text."));
  });

  it("ignores marker examples inside fenced code blocks", () => {
    const input = `# Title

\`\`\`markdown
<!-- readme-badge-gen:start -->
example
<!-- readme-badge-gen:end -->
\`\`\`

Body
`;
    const output = injectBadges(input, BADGES_A);
    assert.match(
      output,
      /^# Title\n\n<!-- readme-badge-gen:start -->\n/
    );
    assert.equal(
      (output.match(/<!-- readme-badge-gen:start -->/g) ?? []).length,
      2
    );
    assert.ok(output.includes("example"));
    assert.ok(output.includes(BADGES_A));
  });

  it("ignores inline marker mentions that are not whole-line pairs", () => {
    const input = `# Title

Use \`<!-- readme-badge-gen:start -->\` and \`<!-- readme-badge-gen:end -->\`.

Body
`;
    const output = injectBadges(input, BADGES_A);
    assert.match(
      output,
      /^# Title\n\n<!-- readme-badge-gen:start -->\n/
    );
    assert.ok(
      output.includes(
        "Use `<!-- readme-badge-gen:start -->` and `<!-- readme-badge-gen:end -->`."
      )
    );
  });

  it("throws on unpaired start marker without modifying intent", () => {
    const input = `# Title

${MARKER_START}

Body
`;
    assert.throws(
      () => injectBadges(input, BADGES_A),
      /unpaired <!-- readme-badge-gen:start -->/
    );
  });

  it("throws on unpaired end marker", () => {
    const input = `# Title

${MARKER_END}

Body
`;
    assert.throws(
      () => injectBadges(input, BADGES_A),
      /unpaired <!-- readme-badge-gen:end -->/
    );
  });

  it("throws when end appears before start", () => {
    const input = `# Title

${MARKER_END}
${MARKER_START}

Body
`;
    assert.throws(
      () => injectBadges(input, BADGES_A),
      /unpaired <!-- readme-badge-gen:end -->/
    );
  });

  it("still ignores unpaired markers inside fenced code blocks", () => {
    const input = `# Title

\`\`\`markdown
<!-- readme-badge-gen:start -->
\`\`\`

Body
`;
    const output = injectBadges(input, BADGES_A);
    assert.match(
      output,
      /^# Title\n\n<!-- readme-badge-gen:start -->\n/
    );
    assert.equal(
      (output.match(/<!-- readme-badge-gen:start -->/g) ?? []).length,
      2
    );
  });
});

describe("injectBadgesIntoFile", () => {
  it("writes on inject and leaves file untouched on dry write:false", async () => {
    const dir = await mkdtemp(join(tmpdir(), "rbg-"));
    const readme = join(dir, "README.md");
    await writeFile(readme, "# Fixture\n\nDocs here.\n", "utf8");

    const preview = await injectBadgesIntoFile(readme, BADGES_A, {
      write: false,
    });
    assert.ok(preview.includes(MARKER_START));
    const before = await readFile(readme, "utf8");
    assert.equal(before, "# Fixture\n\nDocs here.\n");

    await injectBadgesIntoFile(readme, BADGES_A, { write: true });
    const afterInsert = await readFile(readme, "utf8");
    assert.ok(afterInsert.includes(BADGES_A));

    await injectBadgesIntoFile(readme, BADGES_B, { write: true });
    const afterUpdate = await readFile(readme, "utf8");
    assert.ok(afterUpdate.includes(BADGES_B));
    assert.equal(
      (afterUpdate.match(/readme-badge-gen:start/g) ?? []).length,
      1
    );
  });

  it("does not write when markers are unpaired", async () => {
    const dir = await mkdtemp(join(tmpdir(), "rbg-"));
    const readme = join(dir, "README.md");
    const original = `# Fixture\n\n${MARKER_START}\n\nDocs here.\n`;
    await writeFile(readme, original, "utf8");

    await assert.rejects(
      () => injectBadgesIntoFile(readme, BADGES_A, { write: true }),
      /unpaired <!-- readme-badge-gen:start -->/
    );
    assert.equal(await readFile(readme, "utf8"), original);
  });
});
