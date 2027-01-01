import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { fixture, materializeFixture } from "./helpers.js";

// Compiled file lives at dist/test/cli.test.js → repo root is ../..
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const cli = join(root, "dist", "src", "cli.js");

async function runCli(
  args: string[],
  cwd?: string
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [cli, ...args], {
      cwd: cwd ?? root,
      env: process.env,
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("close", (code) => {
      resolvePromise({ code, stdout, stderr });
    });
  });
}

describe("CLI end-to-end", () => {
  it("prints help and version", async () => {
    const help = await runCli(["--help"]);
    assert.equal(help.code, 0);
    assert.match(help.stdout, /readme-badge-gen/);
    assert.match(help.stdout, /--style/);

    const version = await runCli(["--version"]);
    assert.equal(version.code, 0);
    assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+/);
  });

  it("prints badges for a Node fixture", async () => {
    const result = await runCli(["--dir", fixture("node-ts")]);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /npm\/v\/demo-node-ts/);
    assert.match(result.stdout, /style=flat/);
  });

  it("supports style presets", async () => {
    const ftb = await runCli([
      "--dir",
      fixture("node-ts"),
      "--style",
      "for-the-badge",
    ]);
    assert.equal(ftb.code, 0);
    assert.match(ftb.stdout, /style=for-the-badge/);

    const minimal = await runCli([
      "--dir",
      fixture("node-ts"),
      "--style",
      "minimal",
    ]);
    assert.equal(minimal.code, 0);
    assert.match(minimal.stdout, /style=flat-square/);
  });

  it("supports --dry-run without writing", async () => {
    const dir = await mkdtemp(join(tmpdir(), "rbg-cli-"));
    // Copy a minimal project into temp
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({
        name: "dry-run-demo",
        version: "1.0.0",
        license: "MIT",
      }),
      "utf8"
    );
    await writeFile(join(dir, "README.md"), "# Dry Run Demo\n\nBody\n", "utf8");

    const result = await runCli(
      ["--dir", dir, "--inject", "--dry-run", "--style", "minimal"],
      dir
    );
    assert.equal(result.code, 0);
    assert.match(result.stderr, /Dry run/);
    assert.ok(result.stdout.startsWith("# Dry Run Demo\n"));
    assert.match(result.stdout, /readme-badge-gen:start/);
    const readme = await readFile(join(dir, "README.md"), "utf8");
    assert.equal(readme, "# Dry Run Demo\n\nBody\n");
  });

  it("idempotently injects and updates README markers", async () => {
    const dir = await mkdtemp(join(tmpdir(), "rbg-inject-"));
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({
        name: "inject-demo",
        version: "1.0.0",
        license: "MIT",
      }),
      "utf8"
    );
    await writeFile(join(dir, "README.md"), "# Inject Demo\n\nBody\n", "utf8");

    const first = await runCli(["--dir", dir, "--inject"], dir);
    assert.equal(first.code, 0);
    const afterFirst = await readFile(join(dir, "README.md"), "utf8");
    assert.match(afterFirst, /readme-badge-gen:start/);
    assert.match(afterFirst, /npm\/v\/inject-demo/);

    const second = await runCli(
      ["--dir", dir, "--inject", "--style", "for-the-badge"],
      dir
    );
    assert.equal(second.code, 0);
    const afterSecond = await readFile(join(dir, "README.md"), "utf8");
    assert.equal(
      (afterSecond.match(/readme-badge-gen:start/g) ?? []).length,
      1
    );
    assert.match(afterSecond, /style=for-the-badge/);
    assert.match(afterSecond, /Body/);
  });

  it("generates crates and pypi badges from fixtures", async () => {
    const rust = await runCli(["--dir", fixture("rust-crate"), "--only", "version,language"]);
    assert.equal(rust.code, 0);
    assert.match(rust.stdout, /crates\/v\/demo-rust-crate/);

    const workspaceMember = await runCli([
      "--dir",
      fixture("rust-workspace", "crates", "foo"),
      "--only",
      "version,license",
    ]);
    assert.equal(workspaceMember.code, 0);
    assert.match(workspaceMember.stdout, /crates\/v\/demo-workspace-foo/);
    assert.match(workspaceMember.stdout, /badge\/license-MIT-blue/);

    const py = await runCli([
      "--dir",
      fixture("python-pkg"),
      "--only",
      "version,language",
    ]);
    assert.equal(py.code, 0);
    assert.match(py.stdout, /pypi\/v\/demo-python-pkg/);
  });

  it("fails cleanly on unpaired inject markers without writing", async () => {
    const dir = await mkdtemp(join(tmpdir(), "rbg-unpaired-"));
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({
        name: "unpaired-demo",
        version: "1.0.0",
        license: "MIT",
      }),
      "utf8"
    );
    const original = "# Unpaired\n\n<!-- readme-badge-gen:start -->\n\nBody\n";
    await writeFile(join(dir, "README.md"), original, "utf8");

    const unpairedStart = await runCli(["--dir", dir, "--inject"], dir);
    assert.equal(unpairedStart.code, 1);
    assert.match(unpairedStart.stderr, /unpaired <!-- readme-badge-gen:start -->/);
    assert.equal(await readFile(join(dir, "README.md"), "utf8"), original);

    const endOnly = "# Unpaired\n\n<!-- readme-badge-gen:end -->\n\nBody\n";
    await writeFile(join(dir, "README.md"), endOnly, "utf8");
    const unpairedEnd = await runCli(["--dir", dir, "--inject"], dir);
    assert.equal(unpairedEnd.code, 1);
    assert.match(unpairedEnd.stderr, /unpaired <!-- readme-badge-gen:end -->/);
    assert.equal(await readFile(join(dir, "README.md"), "utf8"), endOnly);
  });

  it("emits build badge when workflows + remote exist", async () => {
    const dir = await materializeFixture("workflows");
    const result = await runCli(["--dir", dir, "--only", "build"]);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /workflow\/status\/FunkyBeatz\/workflow-demo\/ci\.yml/);
  });
});
