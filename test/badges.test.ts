import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatBadgeBlock,
  generateBadges,
} from "../src/badges/generate.js";
import { styleQuery } from "../src/badges/styles.js";
import type { ProjectInfo, StylePreset } from "../src/types.js";

function sampleNodeProject(): ProjectInfo {
  return {
    dir: "/tmp/demo",
    ecosystem: "node",
    name: "demo-node-ts",
    version: "2.3.4",
    license: "MIT",
    language: "TypeScript",
    github: {
      owner: "FunkyBeatz",
      repo: "demo-node-ts",
      url: "https://github.com/FunkyBeatz/demo-node-ts.git",
    },
    workflows: [{ fileName: "ci.yml", name: "CI" }],
    node: {
      name: "demo-node-ts",
      version: "2.3.4",
      license: "MIT",
      private: false,
      typescript: true,
    },
  };
}

describe("style presets", () => {
  it("maps presets to Shields.io styles", () => {
    assert.equal(styleQuery("flat"), "flat");
    assert.equal(styleQuery("for-the-badge"), "for-the-badge");
    assert.equal(styleQuery("minimal"), "flat-square");
  });

  for (const style of ["flat", "for-the-badge", "minimal"] as StylePreset[]) {
    it(`emits style=${styleQuery(style)} for ${style}`, () => {
      const badges = generateBadges(sampleNodeProject(), { style });
      assert.ok(badges.length >= 4);
      for (const badge of badges) {
        assert.match(badge.markdown, new RegExp(`style=${styleQuery(style)}`));
      }
      if (style === "minimal") {
        assert.ok(badges.every((b) => b.markdown.includes("color=6e7781")));
      }
    });
  }
});

describe("badge generation", () => {
  it("generates npm version, license, build, language, and bundle-size", () => {
    const badges = generateBadges(sampleNodeProject());
    const kinds = badges.map((b) => b.kind);
    assert.deepEqual(kinds, [
      "license",
      "version",
      "build",
      "language",
      "bundle-size",
    ]);
    assert.match(badges[1]!.markdown, /npm\/v\/demo-node-ts/);
    assert.match(badges[2]!.markdown, /github\/actions\/workflow\/status/);
    assert.match(badges[2]!.markdown, /ci\.yml/);
    assert.match(badges[4]!.markdown, /bundlephobia\/minzip\/demo-node-ts/);
  });

  it("generates crates.io version for Rust", () => {
    const project: ProjectInfo = {
      dir: "/tmp/rust",
      ecosystem: "rust",
      name: "demo-rust-crate",
      version: "0.4.1",
      license: "Apache-2.0",
      language: "Rust",
      workflows: [],
      cargo: {
        name: "demo-rust-crate",
        version: "0.4.1",
        license: "Apache-2.0",
      },
    };
    const badges = generateBadges(project, { only: ["version", "language"] });
    assert.equal(badges.length, 2);
    assert.match(badges[0]!.markdown, /crates\/v\/demo-rust-crate/);
    assert.match(badges[1]!.markdown, /Rust/);
  });

  it("generates PyPI version for Python", () => {
    const project: ProjectInfo = {
      dir: "/tmp/py",
      ecosystem: "python",
      name: "demo-python-pkg",
      version: "1.2.0",
      license: "BSD-3-Clause",
      language: "Python",
      workflows: [],
      pyproject: {
        name: "demo-python-pkg",
        version: "1.2.0",
        license: "BSD-3-Clause",
      },
    };
    const badges = generateBadges(project, { only: ["version"] });
    assert.equal(badges.length, 1);
    assert.match(badges[0]!.markdown, /pypi\/v\/demo-python-pkg/);
  });

  it("falls back to GitHub release version", () => {
    const project: ProjectInfo = {
      dir: "/tmp/unknown",
      ecosystem: "unknown",
      workflows: [],
      github: {
        owner: "FunkyBeatz",
        repo: "misc",
        url: "https://github.com/FunkyBeatz/misc.git",
      },
    };
    const badges = generateBadges(project, { only: ["version"] });
    assert.match(badges[0]!.markdown, /github\/v\/release\/FunkyBeatz\/misc/);
  });

  it("skips npm version and bundle-size for private Node packages", () => {
    const project = sampleNodeProject();
    project.node = { ...project.node!, private: true };
    const badges = generateBadges(project);
    assert.deepEqual(
      badges.map((b) => b.kind),
      ["license", "version", "build", "language"]
    );
    assert.match(badges[1]!.markdown, /github\/v\/release\/FunkyBeatz\/demo-node-ts/);
    assert.ok(!badges.some((b) => b.markdown.includes("npm/v/")));
    assert.ok(!badges.some((b) => b.kind === "bundle-size"));
  });

  it("honors --only and --exclude", () => {
    const only = generateBadges(sampleNodeProject(), {
      only: ["license", "version"],
    });
    assert.deepEqual(
      only.map((b) => b.kind),
      ["license", "version"]
    );

    const excluded = generateBadges(sampleNodeProject(), {
      exclude: ["bundle-size", "build"],
    });
    assert.ok(!excluded.some((b) => b.kind === "bundle-size"));
    assert.ok(!excluded.some((b) => b.kind === "build"));
  });

  it("skips build badge without workflows or remote", () => {
    const project = sampleNodeProject();
    project.workflows = [];
    const badges = generateBadges(project, { only: ["build"] });
    assert.equal(badges.length, 0);
  });

  it("formats a Markdown block", () => {
    const badges = generateBadges(sampleNodeProject(), {
      only: ["license", "version"],
    });
    const block = formatBadgeBlock(badges);
    assert.equal(block.split("\n").length, 2);
    assert.ok(block.includes("!["));
  });
});
