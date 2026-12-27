/** Supported project ecosystems. */
export type Ecosystem = "node" | "rust" | "python" | "unknown";

/** Shields.io style presets exposed by the CLI. */
export type StylePreset = "flat" | "for-the-badge" | "minimal";

/** Badge kinds the generator can emit. */
export type BadgeKind =
  | "license"
  | "version"
  | "build"
  | "language"
  | "bundle-size";

/** Parsed GitHub remote (owner/repo). */
export interface GitHubRemote {
  owner: string;
  repo: string;
  url: string;
}

/** Detected GitHub Actions workflow. */
export interface WorkflowInfo {
  fileName: string;
  name?: string;
}

/** Node/JS/TS package.json summary. */
export interface NodeManifest {
  name?: string;
  version?: string;
  license?: string;
  private?: boolean;
  typescript: boolean;
  nodeEngine?: boolean;
}

/** Cargo.toml summary. */
export interface CargoManifest {
  name?: string;
  version?: string;
  license?: string;
  publish?: boolean;
}

/** pyproject.toml summary. */
export interface PyProjectManifest {
  name?: string;
  version?: string;
  license?: string;
  private?: boolean;
}

/** Full project detection result. */
export interface ProjectInfo {
  dir: string;
  ecosystem: Ecosystem;
  name?: string;
  version?: string;
  license?: string;
  licenseFile?: string;
  language?: string;
  github?: GitHubRemote;
  workflows: WorkflowInfo[];
  node?: NodeManifest;
  cargo?: CargoManifest;
  pyproject?: PyProjectManifest;
}

/** A single generated Markdown badge. */
export interface Badge {
  kind: BadgeKind;
  label: string;
  markdown: string;
}

/** CLI options after parsing argv. */
export interface CliOptions {
  dir: string;
  style: StylePreset;
  only?: BadgeKind[];
  exclude?: BadgeKind[];
  dryRun: boolean;
  inject: boolean;
  readme: string;
  help: boolean;
  version: boolean;
}
