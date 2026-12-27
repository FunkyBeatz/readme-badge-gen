export { parseArgs, HELP_TEXT, parseBadgeList, isBadgeKind } from "./args.js";
export { generateBadges, formatBadgeBlock } from "./badges/generate.js";
export { styleQuery, styleColorParams, isStylePreset } from "./badges/styles.js";
export { detectProject } from "./detect/project.js";
export {
  parseGitHubRemoteUrl,
  parseGitConfigOrigin,
  detectGitHubRemote,
} from "./detect/git.js";
export { detectPackageJson } from "./detect/package-json.js";
export { detectCargo } from "./detect/cargo.js";
export { detectPyProject } from "./detect/pyproject.js";
export { detectWorkflows } from "./detect/workflows.js";
export { detectLicense, inferLicenseFromText } from "./detect/license.js";
export { parseToml, tomlString } from "./detect/toml.js";
export {
  injectBadges,
  injectBadgesIntoFile,
  MARKER_START,
  MARKER_END,
} from "./inject.js";
export type {
  Badge,
  BadgeKind,
  CargoManifest,
  CliOptions,
  Ecosystem,
  GitHubRemote,
  NodeManifest,
  ProjectInfo,
  PyProjectManifest,
  StylePreset,
  WorkflowInfo,
} from "./types.js";
