# readme-badge-gen

<!-- readme-badge-gen:start -->
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat)](https://github.com/FunkyBeatz/readme-badge-gen/blob/HEAD/LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/FunkyBeatz/readme-badge-gen?style=flat)](https://github.com/FunkyBeatz/readme-badge-gen/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/FunkyBeatz/readme-badge-gen/ci.yml?style=flat)](https://github.com/FunkyBeatz/readme-badge-gen/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white&style=flat)](https://www.typescriptlang.org/)
<!-- readme-badge-gen:end -->

**Pretty README badges in one paste. No setup spiral.**

Point this at your project folder and it figures out the license, version, language, and CI badges for you. Paste the Markdown, or let it drop them straight into your README.

## Paste this in your terminal

No install needed. Just run it with `npx` from GitHub:

```bash
npx github:FunkyBeatz/readme-badge-gen
```

Want it written into `README.md` for you?

```bash
npx github:FunkyBeatz/readme-badge-gen --inject
```

## When you need this

- You opened a fresh repo and the README looks naked without those little colored shields.
- You keep copy-pasting badge URLs by hand and messing up the package name every time.
- You want the badges to update themselves next time without hunting through Markdown again.

## What you will see

Something like this (your project fills in the real names):

```markdown
![License](https://img.shields.io/badge/license-MIT-blue?style=flat)
[![npm version](https://img.shields.io/npm/v/my-cool-thing?style=flat)](https://www.npmjs.com/package/my-cool-thing)
[![CI](https://img.shields.io/github/actions/workflow/status/you/my-cool-thing/ci.yml?style=flat)](https://github.com/you/my-cool-thing/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white&style=flat)](https://www.typescriptlang.org/)
```

## The only 3 commands you need

| What you want | Command |
| --- | --- |
| Just print the badges | `npx github:FunkyBeatz/readme-badge-gen` |
| Preview the README change first | `npx github:FunkyBeatz/readme-badge-gen --inject --dry-run` |
| Write / update badges in README.md | `npx github:FunkyBeatz/readme-badge-gen --inject` |

## What you need

- **Node.js 18+** (matches `engines.node` in `package.json`).
- **Git on your PATH** when installing via `npx github:...` (npm clones the repo with git).
- Run it from your **project root** (or pass `--dir`), so the tool can see your manifests.
- It reads whatever is present among:
  - `package.json` (Node / npm)
  - `Cargo.toml` (Rust / crates.io)
  - `pyproject.toml` (Python / PyPI)
  - `.git/config` remote (GitHub owner/repo for CI and release badges)
  - `.github/workflows/*.yml` or `*.yaml` (CI / build badge)
  - `LICENSE` (and common variants) when the manifest omits a license
- For `--inject`, a `README.md` with a top-level `#` heading is ideal so the badge block lands under the title. If the file is missing, the tool creates one; if there is no `#` heading, the markers go at the top.
- A GitHub `origin` remote is needed for CI and GitHub release badges. Without a remote, those badges are skipped (you still get license / language / static version when available).

## Try it in 30 seconds

1. Make a tiny sample project:

```bash
mkdir readme-badge-gen-demo
cd readme-badge-gen-demo
```

2. Save this as `package.json` in that folder:

```json
{
  "name": "readme-badge-gen-demo",
  "version": "0.1.0",
  "private": true,
  "license": "MIT"
}
```

3. Add a fake GitHub remote, then preview badges (no files written):

```bash
git init
git remote add origin https://github.com/example/readme-badge-gen-demo.git
npx github:FunkyBeatz/readme-badge-gen --dry-run
```

Expected output:

```text
Dry run: badge preview (no files written)
![License](https://img.shields.io/badge/license-MIT-blue?style=flat)
[![GitHub release](https://img.shields.io/github/v/release/example/readme-badge-gen-demo?style=flat)](https://github.com/example/readme-badge-gen-demo/releases)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=white&style=flat)](https://developer.mozilla.org/docs/Web/JavaScript)
```

`"private": true` skips npm version and Bundlephobia badges, which is what you want for an unpublished demo.

## Is it safe?

- **100% local.** It only reads files in the folder you point it at.
- **Zero runtime dependencies.** The package ships with no extra npm installs to trust.
- **No login or tracking.** No accounts, no analytics, no network calls from the CLI itself.

## If something goes wrong

| What happened | Quick fix |
| --- | --- |
| `npm error could not determine executable to run` or `404 Not Found` for `readme-badge-gen` | This tool is not on npm. Use `npx github:FunkyBeatz/readme-badge-gen`, not `npx readme-badge-gen`. |
| `npx: command not found` | Install Node.js 18+ from [nodejs.org](https://nodejs.org/), then open a new terminal and try again. |
| `No badges could be generated for this project. Check manifests, license, git remote, and filters.` | You are not in a project root the tool recognizes. `cd` into the folder with `package.json`, `Cargo.toml`, or `pyproject.toml` (or pass `--dir`). |
| CI / GitHub release badges are missing | No usable GitHub remote was found. Add one, for example: `git remote add origin https://github.com/OWNER/REPO.git`, then re-run. CI also needs a workflow under `.github/workflows/`. |
| `Error: Found unpaired <!-- readme-badge-gen:start --> in README...` (or the matching `end` message) | Make sure both `<!-- readme-badge-gen:start -->` and `<!-- readme-badge-gen:end -->` exist on their own lines outside code fences, or delete the orphan and re-run `--inject`. |
| npm / Bundlephobia badge 404s for an unpublished package | Set `"private": true` in `package.json` so the tool skips npm version and Bundlephobia badges (and uses a GitHub release badge when a remote exists), or pass `--exclude bundle-size` and drop the npm version line until you publish. |
| PowerShell splits `--only` / `--exclude` on commas | Quote the list: `npx github:FunkyBeatz/readme-badge-gen --only "license,version,build"`. |
| PowerShell blocks `npx.ps1` (execution policy) | Run `npx.cmd github:FunkyBeatz/readme-badge-gen` instead, or adjust the execution policy for your user. |
| `npx github:...` fails and git is missing | Install [Git for Windows](https://git-scm.com/download/win) (or git on your OS) and ensure `git` is on `PATH`. |
| README uses Windows CRLF line endings | Fine. The tool preserves CRLF when injecting; keep each marker on its own line. |

<details>
<summary><strong>Power user flags, presets &amp; detection details (click to expand)</strong></summary>

### Flags

```
--dir <path>           Project directory (default: current working directory)
--style <preset>       Badge style: flat (default), for-the-badge, minimal
--only <list>          Comma-separated badge kinds to include
--exclude <list>       Comma-separated badge kinds to exclude
--dry-run              Preview output without writing files
--inject, --write      Inject/update badges in README.md (idempotent)
--readme <path>        README path for --inject (default: README.md)
--help, -h             Show help
--version, -v          Show version
```

Filtering examples:

```bash
npx github:FunkyBeatz/readme-badge-gen --only license,version,build
npx github:FunkyBeatz/readme-badge-gen --exclude bundle-size
```

`package.json` with `"private": true` skips npm version and Bundlephobia automatically. For a public but unpublished package, `--exclude bundle-size` drops the size badge; remove or avoid the npm version line until the package is on npm.

### Style presets

```bash
npx github:FunkyBeatz/readme-badge-gen --style flat            # default
npx github:FunkyBeatz/readme-badge-gen --style for-the-badge
npx github:FunkyBeatz/readme-badge-gen --style minimal         # flat-square + muted colors
```

### What it detects

| Source | Used for |
| --- | --- |
| `package.json` | npm name/version/license, TypeScript vs JavaScript, bundle size (`"private": true` skips npm version + Bundlephobia) |
| `Cargo.toml` | crates.io name/version/license (including parent workspace `*.workspace = true` inheritance) |
| `pyproject.toml` | PyPI name/version/license |
| `.git/config` | GitHub owner/repo (HTTPS + SSH); skipped gracefully if missing |
| `.github/workflows/*.{yml,yaml}` | CI / build status badge |
| `LICENSE` (+ variants) | License fallback when manifests omit it |

### Badge kinds

| Kind | Example |
| --- | --- |
| `license` | Detected license (GitHub license badge if the file is unrecognized) |
| `version` | npm / crates.io / PyPI; GitHub release or the manifest version otherwise |
| `build` | GitHub Actions workflow status (when remote + workflow exist) |
| `language` | TypeScript, JavaScript/Node, Rust, or Python |
| `bundle-size` | Bundlephobia minzip (public npm packages only) |

### README injection rules

`--inject` (alias `--write`) updates badges between two HTML comment markers, each on its own line:

```markdown
<!-- readme-badge-gen:start -->
...badges...
<!-- readme-badge-gen:end -->
```

- If markers are missing, the block is inserted **below the first `#` heading**.
- Re-running replaces only the marked block (idempotent).
- Marker pairs inside fenced code blocks are ignored (so docs examples are safe).
- Unpaired start/end markers outside fences cause a clear error and leave the README unchanged.
- Combine with `--dry-run` to print the resulting README without writing it.
- `--readme` paths are resolved relative to the project directory.

### Local development

```bash
npm install
npm run typecheck
npm run build
npm test
```

Requires Node.js 18+.

</details>

MIT © FunkyBeatz
