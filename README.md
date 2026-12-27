# readme-badge-gen

<!-- readme-badge-gen:start -->
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat)](https://github.com/FunkyBeatz/readme-badge-gen/blob/HEAD/LICENSE)
[![npm version](https://img.shields.io/npm/v/readme-badge-gen?style=flat)](https://www.npmjs.com/package/readme-badge-gen)
[![CI](https://img.shields.io/github/actions/workflow/status/FunkyBeatz/readme-badge-gen/ci.yml?style=flat)](https://github.com/FunkyBeatz/readme-badge-gen/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white&style=flat)](https://www.typescriptlang.org/)
[![bundle size](https://img.shields.io/bundlephobia/minzip/readme-badge-gen?style=flat)](https://bundlephobia.com/package/readme-badge-gen)
<!-- readme-badge-gen:end -->

Zero-config CLI that generates Shields.io Markdown badges for your README.

Detects your project from the current directory (Node/`package.json`, Rust/`Cargo.toml`, or Python/`pyproject.toml`), reads the GitHub remote and Actions workflows, then prints copy-ready badges — or injects them into `README.md` idempotently.

## Install

No install required:

```bash
npx readme-badge-gen
```

Or add as a local/dev dependency if you prefer:

```bash
npm install --save-dev readme-badge-gen
```

## Quick start

```bash
# Print badges for the current project
npx readme-badge-gen

# Preview README injection without writing
npx readme-badge-gen --inject --dry-run

# Inject / update badges in README.md
npx readme-badge-gen --inject
```

## What it detects

| Source | Used for |
| --- | --- |
| `package.json` | npm name/version/license, TypeScript vs JavaScript, bundle size |
| `Cargo.toml` | crates.io name/version/license |
| `pyproject.toml` | PyPI name/version/license |
| `.git/config` | GitHub owner/repo (HTTPS + SSH); skipped gracefully if missing |
| `.github/workflows/*.{yml,yaml}` | CI / build status badge |
| `LICENSE` (+ variants) | License fallback when manifests omit it |

## Badge types

| Kind | Example |
| --- | --- |
| `license` | Detected license (GitHub license badge if the file is unrecognized) |
| `version` | npm / crates.io / PyPI; GitHub release or the manifest version otherwise |
| `build` | GitHub Actions workflow status (when remote + workflow exist) |
| `language` | TypeScript, JavaScript/Node, Rust, or Python |
| `bundle-size` | Bundlephobia minzip (public npm packages) |

## Style presets

```bash
npx readme-badge-gen --style flat            # default
npx readme-badge-gen --style for-the-badge
npx readme-badge-gen --style minimal         # flat-square + muted colors
```

## Flags

```
--dir <path>           Project directory (default: cwd)
--style <preset>       flat | for-the-badge | minimal
--only <list>          Include only these kinds (comma-separated)
--exclude <list>       Exclude kinds (comma-separated)
--dry-run              Preview without writing files
--inject, --write      Inject/update badges in README.md
--readme <path>        README path for --inject (default: README.md)
--help, -h             Show help
--version, -v          Show version
```

### Filtering examples

```bash
npx readme-badge-gen --only license,version,build
npx readme-badge-gen --exclude bundle-size
```

## README injection

`--inject` (alias `--write`) updates badges between two HTML comment markers,
each on its own line:

```markdown
<!-- readme-badge-gen:start -->
…badges…
<!-- readme-badge-gen:end -->
```

- If markers are missing, the block is inserted **below the first `#` heading**.
- Re-running replaces only the marked block (idempotent).
- Marker pairs inside fenced code blocks are ignored (so docs examples are safe).
- Combine with `--dry-run` to print the resulting README without writing it.
- `--readme` paths are resolved relative to the project directory.

## Development

```bash
npm install
npm run typecheck
npm run build
npm test
```

Requires Node.js 18+.

## License

MIT © FunkyBeatz
