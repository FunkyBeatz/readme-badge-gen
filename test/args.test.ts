import assert from "node:assert/strict";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { parseArgs, parseBadgeList } from "../src/args.js";

describe("parseArgs", () => {
  it("applies defaults", () => {
    const opts = parseArgs([], "/proj");
    assert.equal(opts.dir, "/proj");
    assert.equal(opts.style, "flat");
    assert.equal(opts.dryRun, false);
    assert.equal(opts.inject, false);
    assert.equal(opts.readme, "README.md");
  });

  it("parses style, dry-run, inject aliases, filters, and paths", () => {
    const opts = parseArgs(
      [
        "--dir",
        "packages/cli",
        "--style=for-the-badge",
        "--dry-run",
        "--write",
        "--only",
        "license,version",
        "--exclude=bundle-size",
        "--readme",
        "docs/README.md",
      ],
      "/proj"
    );
    assert.equal(opts.dir, resolve("/proj", "packages/cli"));
    assert.equal(opts.style, "for-the-badge");
    assert.equal(opts.dryRun, true);
    assert.equal(opts.inject, true);
    assert.deepEqual(opts.only, ["license", "version"]);
    assert.deepEqual(opts.exclude, ["bundle-size"]);
    assert.equal(opts.readme, "docs/README.md");
  });

  it("parses help and version flags", () => {
    assert.equal(parseArgs(["--help"]).help, true);
    assert.equal(parseArgs(["-v"]).version, true);
  });

  it("rejects unknown style and unknown args", () => {
    assert.throws(() => parseArgs(["--style", "neon"]), /Unknown style/);
    assert.throws(() => parseArgs(["--nope"]), /Unknown argument/);
  });
});

describe("parseBadgeList", () => {
  it("parses comma-separated kinds", () => {
    assert.deepEqual(parseBadgeList("license, build ,language"), [
      "license",
      "build",
      "language",
    ]);
  });

  it("rejects unknown kinds", () => {
    assert.throws(() => parseBadgeList("stars"), /Unknown badge kind/);
  });
});
