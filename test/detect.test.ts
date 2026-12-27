import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { detectCargo } from "../src/detect/cargo.js";
import {
  detectGitHubRemote,
  parseGitConfigOrigin,
  parseGitHubRemoteUrl,
} from "../src/detect/git.js";
import { detectLicense, inferLicenseFromText } from "../src/detect/license.js";
import { detectPackageJson } from "../src/detect/package-json.js";
import { detectProject } from "../src/detect/project.js";
import { detectPyProject } from "../src/detect/pyproject.js";
import { detectWorkflows } from "../src/detect/workflows.js";
import { fixture, materializeFixture } from "./helpers.js";

describe("package.json detection", () => {
  it("parses Node/TS package metadata", async () => {
    const pkg = await detectPackageJson(fixture("node-ts"));
    assert.ok(pkg);
    assert.equal(pkg!.name, "demo-node-ts");
    assert.equal(pkg!.version, "2.3.4");
    assert.equal(pkg!.license, "MIT");
    assert.equal(pkg!.typescript, true);
  });
});

describe("Cargo.toml detection", () => {
  it("parses Rust crate metadata", async () => {
    const cargo = await detectCargo(fixture("rust-crate"));
    assert.ok(cargo);
    assert.equal(cargo!.name, "demo-rust-crate");
    assert.equal(cargo!.version, "0.4.1");
    assert.equal(cargo!.license, "Apache-2.0");
  });

  it("inherits version and license from a parent workspace Cargo.toml", async () => {
    const cargo = await detectCargo(fixture("rust-workspace", "crates", "foo"));
    assert.ok(cargo);
    assert.equal(cargo!.name, "demo-workspace-foo");
    assert.equal(cargo!.version, "0.9.0");
    assert.equal(cargo!.license, "MIT");
  });
});

describe("pyproject.toml detection", () => {
  it("parses Python project metadata including license table", async () => {
    const py = await detectPyProject(fixture("python-pkg"));
    assert.ok(py);
    assert.equal(py!.name, "demo-python-pkg");
    assert.equal(py!.version, "1.2.0");
    assert.equal(py!.license, "BSD-3-Clause");
  });
});

describe("git remote detection", () => {
  it("parses HTTPS GitHub remotes", () => {
    const remote = parseGitHubRemoteUrl(
      "https://github.com/FunkyBeatz/readme-badge-gen.git"
    );
    assert.deepEqual(remote, {
      owner: "FunkyBeatz",
      repo: "readme-badge-gen",
      url: "https://github.com/FunkyBeatz/readme-badge-gen.git",
    });
  });

  it("parses SSH GitHub remotes", () => {
    const remote = parseGitHubRemoteUrl(
      "git@github.com:FunkyBeatz/readme-badge-gen.git"
    );
    assert.equal(remote?.owner, "FunkyBeatz");
    assert.equal(remote?.repo, "readme-badge-gen");
  });

  it("parses ssh:// GitHub remotes", () => {
    const remote = parseGitHubRemoteUrl(
      "ssh://git@github.com/FunkyBeatz/readme-badge-gen.git"
    );
    assert.equal(remote?.owner, "FunkyBeatz");
    assert.equal(remote?.repo, "readme-badge-gen");
  });

  it("returns undefined for non-GitHub remotes", () => {
    assert.equal(
      parseGitHubRemoteUrl("https://gitlab.com/acme/app.git"),
      undefined
    );
  });

  it("reads origin URL from .git/config", () => {
    const config = `[remote "origin"]\n\turl = git@github.com:a/b.git\n`;
    assert.equal(parseGitConfigOrigin(config), "git@github.com:a/b.git");
  });

  it("detects HTTPS remote from fixture", async () => {
    const dir = await materializeFixture("git-https");
    const remote = await detectGitHubRemote(dir);
    assert.equal(remote?.owner, "FunkyBeatz");
    assert.equal(remote?.repo, "demo-https");
  });

  it("detects SSH remote from fixture", async () => {
    const dir = await materializeFixture("git-ssh");
    const remote = await detectGitHubRemote(dir);
    assert.equal(remote?.owner, "FunkyBeatz");
    assert.equal(remote?.repo, "demo-ssh");
  });

  it("gracefully returns undefined when no remote exists", async () => {
    const dir = await materializeFixture("git-none");
    const remote = await detectGitHubRemote(dir);
    assert.equal(remote, undefined);
  });
});

describe("workflow detection", () => {
  it("finds .yml and .yaml workflows", async () => {
    const workflows = await detectWorkflows(fixture("workflows"));
    assert.equal(workflows.length, 2);
    assert.deepEqual(
      workflows.map((w) => w.fileName).sort(),
      ["ci.yml", "release.yaml"]
    );
    assert.equal(
      workflows.find((w) => w.fileName === "ci.yml")?.name,
      "CI"
    );
  });
});

describe("license detection", () => {
  it("infers MIT from LICENSE text", () => {
    assert.equal(
      inferLicenseFromText("MIT License\n\nCopyright (c) 2026"),
      "MIT"
    );
  });

  it("uses LICENSE file when manifest has no license", async () => {
    const license = await detectLicense(fixture("node-ts"));
    assert.equal(license, "MIT");
  });
});

describe("detectProject integration", () => {
  it("detects a TypeScript Node project", async () => {
    const project = await detectProject(fixture("node-ts"));
    assert.equal(project.ecosystem, "node");
    assert.equal(project.language, "TypeScript");
    assert.equal(project.name, "demo-node-ts");
    assert.equal(project.license, "MIT");
  });

  it("detects a Rust project", async () => {
    const project = await detectProject(fixture("rust-crate"));
    assert.equal(project.ecosystem, "rust");
    assert.equal(project.language, "Rust");
    assert.equal(project.name, "demo-rust-crate");
  });

  it("detects a nested Cargo workspace member with inherited fields", async () => {
    const project = await detectProject(fixture("rust-workspace", "crates", "foo"));
    assert.equal(project.ecosystem, "rust");
    assert.equal(project.name, "demo-workspace-foo");
    assert.equal(project.version, "0.9.0");
    assert.equal(project.license, "MIT");
  });

  it("detects a Python project", async () => {
    const project = await detectProject(fixture("python-pkg"));
    assert.equal(project.ecosystem, "python");
    assert.equal(project.language, "Python");
    assert.equal(project.name, "demo-python-pkg");
  });

  it("detects workflows and GitHub remote together", async () => {
    const dir = await materializeFixture("workflows");
    const project = await detectProject(dir);
    assert.equal(project.github?.repo, "workflow-demo");
    assert.equal(project.workflows.length, 2);
  });
});
