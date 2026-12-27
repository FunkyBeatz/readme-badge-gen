import type {
  Badge,
  BadgeKind,
  ProjectInfo,
  StylePreset,
} from "../types.js";
import { styleColorParams, styleQuery } from "./styles.js";

function encodePath(value: string): string {
  return encodeURIComponent(value).replace(/%2F/gi, "/");
}

function shieldUrl(path: string, style: StylePreset): string {
  const base = `https://img.shields.io/${path}`;
  const sep = path.includes("?") ? "&" : "?";
  return `${base}${sep}style=${styleQuery(style)}${styleColorParams(style)}`;
}

function md(alt: string, imageUrl: string, linkUrl?: string): string {
  const img = `![${alt}](${imageUrl})`;
  return linkUrl ? `[${img}](${linkUrl})` : img;
}

function versionBadge(
  project: ProjectInfo,
  style: StylePreset
): Badge | undefined {
  const { ecosystem, name, github } = project;
  if (ecosystem === "node" && name && !project.node?.private) {
    const url = shieldUrl(`npm/v/${encodePath(name)}`, style);
    return {
      kind: "version",
      label: "version",
      markdown: md("npm version", url, `https://www.npmjs.com/package/${name}`),
    };
  }
  if (ecosystem === "rust" && name) {
    const url = shieldUrl(`crates/v/${encodePath(name)}`, style);
    return {
      kind: "version",
      label: "version",
      markdown: md(
        "crates.io version",
        url,
        `https://crates.io/crates/${name}`
      ),
    };
  }
  if (ecosystem === "python" && name) {
    const url = shieldUrl(`pypi/v/${encodePath(name)}`, style);
    return {
      kind: "version",
      label: "version",
      markdown: md("PyPI version", url, `https://pypi.org/project/${name}/`),
    };
  }
  if (github) {
    const url = shieldUrl(
      `github/v/release/${encodePath(github.owner)}/${encodePath(github.repo)}`,
      style
    );
    return {
      kind: "version",
      label: "version",
      markdown: md(
        "GitHub release",
        url,
        `https://github.com/${github.owner}/${github.repo}/releases`
      ),
    };
  }
  return undefined;
}

function licenseBadge(
  project: ProjectInfo,
  style: StylePreset
): Badge | undefined {
  const { license, github } = project;
  if (github) {
    const url = shieldUrl(
      `github/license/${encodePath(github.owner)}/${encodePath(github.repo)}`,
      style
    );
    return {
      kind: "license",
      label: "license",
      markdown: md(
        "License",
        url,
        `https://github.com/${github.owner}/${github.repo}/blob/HEAD/LICENSE`
      ),
    };
  }
  if (license) {
    const url = shieldUrl(`badge/License-${encodePath(license)}-blue`, style);
    return {
      kind: "license",
      label: "license",
      markdown: md("License", url),
    };
  }
  return undefined;
}

function buildBadge(
  project: ProjectInfo,
  style: StylePreset
): Badge | undefined {
  const { github, workflows } = project;
  if (!github || workflows.length === 0) return undefined;

  // Prefer a workflow named ci / test / build, else the first one
  const preferred =
    workflows.find((w) => /^(ci|test|build|check)\b/i.test(w.fileName)) ??
    workflows.find((w) => /\bci\b|\btest\b|\bbuild\b/i.test(w.name ?? "")) ??
    workflows[0]!;

  const path = `github/actions/workflow/status/${encodePath(github.owner)}/${encodePath(github.repo)}/${encodePath(preferred.fileName)}`;
  const url = `${shieldUrl(path, style)}&branch=main`;

  return {
    kind: "build",
    label: "build",
    markdown: md(
      "CI",
      url,
      `https://github.com/${github.owner}/${github.repo}/actions`
    ),
  };
}

function languageBadge(
  project: ProjectInfo,
  style: StylePreset
): Badge | undefined {
  const { language, ecosystem } = project;
  if (!language) return undefined;

  let path: string;
  let alt: string;
  let link: string | undefined;

  if (ecosystem === "node" && language === "TypeScript") {
    path = "badge/TypeScript-3178C6?logo=typescript&logoColor=white";
    alt = "TypeScript";
    link = "https://www.typescriptlang.org/";
  } else if (ecosystem === "node") {
    path = "badge/Node.js-339933?logo=nodedotjs&logoColor=white";
    alt = "Node.js";
    link = "https://nodejs.org/";
  } else if (ecosystem === "rust") {
    path = "badge/Rust-000000?logo=rust&logoColor=white";
    alt = "Rust";
    link = "https://www.rust-lang.org/";
  } else if (ecosystem === "python") {
    path = "badge/Python-3776AB?logo=python&logoColor=white";
    alt = "Python";
    link = "https://www.python.org/";
  } else {
    path = `badge/${encodePath(language)}-informational`;
    alt = language;
  }

  // For static badges, style must merge carefully with existing query
  const url = shieldUrl(path, style);
  return {
    kind: "language",
    label: "language",
    markdown: md(alt, url, link),
  };
}

function bundleSizeBadge(
  project: ProjectInfo,
  style: StylePreset
): Badge | undefined {
  if (project.ecosystem !== "node") return undefined;
  const name = project.name;
  if (!name || project.node?.private) return undefined;

  const url = shieldUrl(`bundlephobia/minzip/${encodePath(name)}`, style);
  return {
    kind: "bundle-size",
    label: "bundle-size",
    markdown: md(
      "bundle size",
      url,
      `https://bundlephobia.com/package/${name}`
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
