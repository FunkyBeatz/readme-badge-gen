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

## Is it safe?

- **100% local.** It only reads files in the folder you point it at.
- **Zero runtime dependencies.** The package ships with no extra npm installs to trust.
- **No login or tracking.** No accounts, no analytics, no network calls from the CLI itself.

## If something goes wrong

| What happened | Quick fix |
| --- | --- |
| `npx: command not found` | Install Node.js 18+ from [nodejs.org](https://nodejs.org/), then open a new terminal and try again. |
| Missing markers or unpaired marker error | Make sure `<!-- readme-badge-gen:start -->` and `<!-- readme-badge-gen:end -->` both exist on their own lines outside code fences, or delete the orphan and re-run `--inject`. |
| No badges detected | Run from the project root (or pass `--dir`), and check that you have a `package.json`, `Cargo.toml`, or `pyproject.toml`, plus a license / git remote if you want those badges. |
| npm / Bundlephobia badge 404s for an unpublished package | Set `"private": true` in `package.json` so the tool skips npm version and Bundlephobia badges (and uses a GitHub release badge when a remote exists), or pass `--exclude bundle-size` and drop the npm version line until you publish. |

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
