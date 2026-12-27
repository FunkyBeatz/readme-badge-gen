import type {
  Badge,
  BadgeKind,
  GitHubRemote,
  ProjectInfo,
  StylePreset,
} from "../types.js";
import { styleColorParams, styleQuery } from "./styles.js";

/** Percent-encode a value so it is safe inside a Markdown link target. */
function encode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodePath(value: string): string {
  return value
    .split("/")
    .map((part) => encode(part).replace(/^%40/, "@"))
    .join("/");
}

/** Escape a segment of a Shields.io static badge path. */
function staticSegment(value: string): string {
  return encode(value.replace(/-/g, "--").replace(/_/g, "__"));
}

function staticBadge(label: string, message: string | undefined, color: string): string {
  const parts = [label, ...(message === undefined ? [] : [message])].map(staticSegment);
  return `badge/${parts.join("-")}-${color}`;
}

function shieldUrl(path: string, style: StylePreset): string {
  const sep = path.includes("?") ? "&" : "?";
  return `https://img.shields.io/${path}${sep}style=${styleQuery(style)}${styleColorParams(style)}`;
}

function md(alt: string, imageUrl: string, linkUrl?: string): string {
  const img = `![${alt}](${imageUrl})`;
  return linkUrl ? `[${img}](${linkUrl})` : img;
}

function repoUrl(github: GitHubRemote): string {
  return `https://github.com/${encodePath(github.owner)}/${encodePath(github.repo)}`;
}

function repoPath(github: GitHubRemote): string {
  return `${encodePath(github.owner)}/${encodePath(github.repo)}`;
}

function versionBadge(project: ProjectInfo, style: StylePreset): Badge | undefined {
  const { ecosystem, name, version, github } = project;
  const make = (alt: string, path: string, link?: string): Badge => ({
    kind: "version",
    label: "version",
    markdown: md(alt, shieldUrl(path, style), link),
  });

  if (name) {
    const pkg = encodePath(name);
    if (ecosystem === "node" && !project.node?.private) {
      return make("npm version", `npm/v/${pkg}`, `https://www.npmjs.com/package/${pkg}`);
    }
    if (ecosystem === "rust" && project.cargo?.publish !== false) {
      return make("crates.io version", `crates/v/${pkg}`, `https://crates.io/crates/${pkg}`);
    }
    if (ecosystem === "python" && !project.pyproject?.private) {
      return make("PyPI version", `pypi/v/${pkg}`, `https://pypi.org/project/${pkg}/`);
    }
  }
  if (github) {
    return make(
      "GitHub release",
      `github/v/release/${repoPath(github)}`,
      `${repoUrl(github)}/releases`
    );
  }
  if (version) return make("version", staticBadge("version", version, "blue"));
  return undefined;
}

function licenseBadge(project: ProjectInfo, style: StylePreset): Badge | undefined {
  const { license, licenseFile, github } = project;
  const link =
    github && licenseFile
      ? `${repoUrl(github)}/blob/HEAD/${encodePath(licenseFile)}`
      : undefined;

  let path: string;
  if (license) {
    path = staticBadge("license", license, "blue");
  } else if (github && licenseFile) {
    path = `github/license/${repoPath(github)}`;
  } else {
    return undefined;
  }

  return {
    kind: "license",
    label: "license",
    markdown: md("License", shieldUrl(path, style), link),
  };
}

function buildBadge(project: ProjectInfo, style: StylePreset): Badge | undefined {
  const { github, workflows } = project;
  if (!github || workflows.length === 0) return undefined;

  // Prefer a workflow named ci / test / build, else the first one
  const ciLike = /(^|[^a-z])(ci|tests?|build|checks?|main)([^a-z]|$)/i;
  const preferred =
    workflows.find((w) => ciLike.test(w.fileName.replace(/\.ya?ml$/i, ""))) ??
    workflows.find((w) => ciLike.test(w.name ?? "")) ??
    workflows[0]!;

  const file = encode(preferred.fileName);
  return {
    kind: "build",
    label: "build",
    markdown: md(
      "CI",
      shieldUrl(`github/actions/workflow/status/${repoPath(github)}/${file}`, style),
      `${repoUrl(github)}/actions/workflows/${file}`
    ),
  };
}

const LANGUAGES: Record<string, { color: string; logo: string; link: string }> = {
  TypeScript: { color: "3178C6", logo: "typescript", link: "https://www.typescriptlang.org/" },
  JavaScript: { color: "F7DF1E", logo: "javascript", link: "https://developer.mozilla.org/docs/Web/JavaScript" },
  "Node.js": { color: "5FA04E", logo: "nodedotjs", link: "https://nodejs.org/" },
  Rust: { color: "000000", logo: "rust", link: "https://www.rust-lang.org/" },
  Python: { color: "3776AB", logo: "python", link: "https://www.python.org/" },
};

function languageBadge(project: ProjectInfo, style: StylePreset): Badge | undefined {
  const { language } = project;
  if (!language) return undefined;

  const known = Object.hasOwn(LANGUAGES, language) ? LANGUAGES[language] : undefined;
  const path = known
    ? `${staticBadge(language, undefined, known.color)}?logo=${known.logo}&logoColor=white`
    : staticBadge(language, undefined, "informational");

  return {
    kind: "language",
    label: "language",
    markdown: md(language, shieldUrl(path, style), known?.link),
  };
}

function bundleSizeBadge(project: ProjectInfo, style: StylePreset): Badge | undefined {
  const { name } = project;
  if (project.ecosystem !== "node" || !name || project.node?.private) return undefined;

  const pkg = encodePath(name);
  return {
    kind: "bundle-size",
    label: "bundle-size",
    markdown: md(
      "bundle size",
      shieldUrl(`bundlephobia/minzip/${pkg}`, style),
      `https://bundlephobia.com/package/${pkg}`
    ),
  };
}

const GENERATORS: Record<
  BadgeKind,
  (project: ProjectInfo, style: StylePreset) => Badge | undefined
> = {
  license: licenseBadge,
  version: versionBadge,
  build: buildBadge,
  language: languageBadge,
  "bundle-size": bundleSizeBadge,
};

const DEFAULT_ORDER: BadgeKind[] = [
  "license",
  "version",
  "build",
  "language",
  "bundle-size",
];

export interface GenerateOptions {
  style?: StylePreset;
  only?: BadgeKind[];
  exclude?: BadgeKind[];
}

/** Generate Shields.io Markdown badges for a detected project. */
export function generateBadges(
  project: ProjectInfo,
  options: GenerateOptions = {}
): Badge[] {
  const style = options.style ?? "flat";
  let kinds = [...DEFAULT_ORDER];

  if (options.only?.length) {
    const only = new Set(options.only);
    kinds = kinds.filter((k) => only.has(k));
  }
  if (options.exclude?.length) {
    const exclude = new Set(options.exclude);
    kinds = kinds.filter((k) => !exclude.has(k));
  }

  const badges: Badge[] = [];
  for (const kind of kinds) {
    const badge = GENERATORS[kind](project, style);
    if (badge) badges.push(badge);
  }
  return badges;
}

/** Join badges into a single Markdown block (one badge per line). */
export function formatBadgeBlock(badges: Badge[]): string {
  return badges.map((b) => b.markdown).join("\n");
}
