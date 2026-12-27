import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { generateBadges } from "../src/badges/generate.js";
import { parseGitHubRemoteUrl } from "../src/detect/git.js";
import { inferLicenseFromText } from "../src/detect/license.js";
import { detectProject } from "../src/detect/project.js";
import { parseToml, tomlString, tomlValue } from "../src/detect/toml.js";
import { injectBadges, MARKER_END, MARKER_START } from "../src/inject.js";

async function project(files: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), "rbg-edge-"));
  for (const [name, body] of Object.entries(files)) {
    await mkdir(join(dir, name, ".."), { recursive: true });
    await writeFile(join(dir, name), body, "utf8");
  }
  return detectProject(dir);
}

describe("edge cases", () => {
  it("parses multi-line TOML arrays, strings, and quoted keys", () => {
    const toml = parseToml(`
[project]
description = """
name = "wrong"
"""
classifiers = [
  "Private :: Do Not Upload", # comment
]
name = 'real'
"quoted.key" = "x"
`);
    assert.equal(tomlString(toml, "project", "name"), "real");
    assert.equal(tomlString(toml, "project", "quoted.key"), "x");
    assert.deepEqual(tomlValue(toml, "project", "classifiers"), ["Private :: Do Not Upload"]);
  });

  it("escapes hyphens in static license badges", async () => {
    const p = await project({ "Cargo.toml": '[package]\nname = "c"\nlicense = "Apache-2.0"\n' });
    const [badge] = generateBadges(p, { only: ["license"] });
    assert.match(badge!.markdown, /badge\/license-Apache--2\.0-blue/);
  });

  it("resolves Cargo workspace inheritance and publish = false", async () => {
    const p = await project({
      "Cargo.toml":
        '[package]\nname = "c"\nversion.workspace = true\npublish = false\n[workspace.package]\nversion = "3.0.0"\n',
    });
    assert.equal(p.version, "3.0.0");
    const [badge] = generateBadges(p, { only: ["version"] });
    assert.match(badge!.markdown, /badge\/version-3\.0\.0-blue/);
  });

  it("resolves nested Cargo member inheritance from parent workspace", async () => {
    const dir = await mkdtemp(join(tmpdir(), "rbg-nested-"));
    await mkdir(join(dir, "crates", "foo"), { recursive: true });
    await writeFile(
      join(dir, "Cargo.toml"),
      '[workspace]\nmembers = ["crates/foo"]\n[workspace.package]\nversion = "4.2.0"\nlicense = "Apache-2.0"\n',
      "utf8"
    );
    await writeFile(
      join(dir, "crates", "foo", "Cargo.toml"),
      '[package]\nname = "nested-foo"\nversion.workspace = true\nlicense.workspace = true\n',
      "utf8"
    );
    const member = await detectProject(join(dir, "crates", "foo"));
    assert.equal(member.name, "nested-foo");
    assert.equal(member.version, "4.2.0");
    assert.equal(member.license, "Apache-2.0");
  });

  it("supports Poetry manifests and license classifiers", async () => {
    const p = await project({
      "pyproject.toml":
        '[tool.poetry]\nname = "py"\nversion = "1.0"\nclassifiers = [\n  "License :: OSI Approved :: MIT License",\n]\n',
    });
    assert.equal(p.name, "py");
    assert.equal(p.license, "MIT");
  });

  it("handles scoped npm packages and detects tsconfig.json", async () => {
    const p = await project({
      "package.json": JSON.stringify({ name: "@acme/lib", version: "1.0.0" }),
      "tsconfig.json": "{}",
    });
    assert.equal(p.language, "TypeScript");
    const [badge] = generateBadges(p, { only: ["version"] });
    assert.match(badge!.markdown, /npm\/v\/@acme\/lib/);
  });

  it("uses GitHub release and no bundle size for private packages", async () => {
    const p = await project({
      "package.json": JSON.stringify({ name: "app", private: true, engines: { node: ">=20" } }),
      ".git/config": '[remote "origin"]\n\turl = git@github.com:acme/app.git\n',
    });
    assert.equal(p.language, "Node.js");
    const badges = generateBadges(p);
    assert.deepEqual(badges.map((b) => b.kind), ["version", "language"]);
    assert.match(badges[0]!.markdown, /github\/v\/release\/acme\/app/);
  });

  it("drops credentials embedded in remote URLs", () => {
    const remote = parseGitHubRemoteUrl("https://user:secret@github.com/acme/app.git");
    assert.equal(remote?.url, "https://github.com/acme/app.git");
  });

  it("distinguishes GPL-3.0 from AGPL-3.0", () => {
    const gpl = `GNU GENERAL PUBLIC LICENSE\n Version 3, 29 June 2007\n${"x".repeat(2000)}GNU Affero General Public License`;
    assert.equal(inferLicenseFromText(gpl), "GPL-3.0");
  });

  it("reports a missing project directory", async () => {
    await assert.rejects(detectProject(join(tmpdir(), "rbg-does-not-exist")), /not found/);
  });

  it("fills empty markers and preserves CRLF line endings", () => {
    const input = `# T\r\n\r\n${MARKER_START}\r\n${MARKER_END}\r\n`;
    const out = injectBadges(input, "A\nB");
    assert.equal(out, `# T\r\n\r\n${MARKER_START}\r\nA\r\nB\r\n${MARKER_END}\r\n`);
    assert.equal(injectBadges(out, "A\nB"), out);
  });

  it("skips headings inside code fences", () => {
    const input = "```sh\n# comment\n```\n\n# Title\nBody\n";
    const out = injectBadges(input, "A");
    assert.ok(out.includes(`# Title\n\n${MARKER_START}\nA\n${MARKER_END}\n\nBody\n`));
  });
});
