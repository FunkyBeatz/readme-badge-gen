/**
 * Minimal TOML subset reader for Cargo.toml / pyproject.toml.
 * Handles strings, booleans, numbers, inline tables, and dotted keys
 * well enough for the fields we care about — no runtime dependency.
 */

export type TomlValue =
  | string
  | number
  | boolean
  | TomlValue[]
  | { [key: string]: TomlValue };

export type TomlTable = { [key: string]: TomlValue };

function stripComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) {
      if (i === 0 || line[i - 1] !== "\\") inDouble = !inDouble;
    } else if (ch === "#" && !inSingle && !inDouble) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line;
}

function parseString(raw: string): string | null {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"""') && trimmed.endsWith('"""') && trimmed.length >= 6) ||
    (trimmed.startsWith("'''") && trimmed.endsWith("'''") && trimmed.length >= 6)
  ) {
    return trimmed.slice(3, -3);
  }
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
  }
  return null;
}

function parseScalar(raw: string): TomlValue {
  const trimmed = raw.trim();
  const asString = parseString(trimmed);
  if (asString !== null) return asString;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) return Number(trimmed);
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return parseInlineTable(trimmed);
  }
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    return parseArray(trimmed);
  }
  // Bare strings (non-standard but common enough for license = MIT)
  if (/^[A-Za-z0-9._+-]+$/.test(trimmed)) return trimmed;
  return trimmed;
}

function splitTopLevel(content: string, delimiter: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let current = "";
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) {
      if (i === 0 || content[i - 1] !== "\\") inDouble = !inDouble;
    } else if (!inSingle && !inDouble) {
      if (ch === "{" || ch === "[") depth++;
      else if (ch === "}" || ch === "]") depth--;
      else if (ch === delimiter && depth === 0) {
        parts.push(current);
        current = "";
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current);
  return parts;
}

function parseInlineTable(raw: string): TomlTable {
  const inner = raw.trim().slice(1, -1).trim();
  const table: TomlTable = {};
  if (!inner) return table;
  for (const part of splitTopLevel(inner, ",")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = parseScalar(part.slice(eq + 1));
    setDotted(table, key, value);
  }
  return table;
}

function parseArray(raw: string): TomlValue[] {
  const inner = raw.trim().slice(1, -1).trim();
  if (!inner) return [];
  return splitTopLevel(inner, ",").map((p) => parseScalar(p));
}

function setDotted(target: TomlTable, keyPath: string, value: TomlValue): void {
  const parts = keyPath.split(".").map((p) => p.trim());
  let current: TomlTable = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]!;
    const next = current[part];
    if (!next || typeof next !== "object" || Array.isArray(next)) {
      current[part] = {};
    }
    current = current[part] as TomlTable;
  }
  current[parts[parts.length - 1]!] = value;
}

function ensureTable(root: TomlTable, path: string[]): TomlTable {
  let current = root;
  for (const part of path) {
    const next = current[part];
    if (!next || typeof next !== "object" || Array.isArray(next)) {
      current[part] = {};
    }
    current = current[part] as TomlTable;
  }
  return current;
}

/** Parse a TOML document into nested plain objects. */
export function parseToml(source: string): TomlTable {
  const root: TomlTable = {};
  let current = root;
  const lines = source.replace(/\r\n/g, "\n").split("\n");

  for (const original of lines) {
    const line = stripComment(original).trim();
    if (!line) continue;

    if (line.startsWith("[[") && line.endsWith("]]")) {
      // Array-of-tables: keep last entry as an object for simple lookups
      const path = line
        .slice(2, -2)
        .split(".")
        .map((p) => p.trim());
      const parentPath = path.slice(0, -1);
      const key = path[path.length - 1]!;
      const parent = ensureTable(root, parentPath);
      const existing = parent[key];
      const entry: TomlTable = {};
      if (Array.isArray(existing)) {
        existing.push(entry);
      } else {
        parent[key] = [entry];
      }
      current = entry;
      continue;
    }

    if (line.startsWith("[") && line.endsWith("]")) {
      const path = line
        .slice(1, -1)
        .split(".")
        .map((p) => p.trim());
      current = ensureTable(root, path);
      continue;
    }

    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const value = parseScalar(line.slice(eq + 1));
    setDotted(current, key, value);
  }

  return root;
}

/** Read a nested string value from a TOML table. */
export function tomlString(
  table: TomlTable | undefined,
  ...path: string[]
): string | undefined {
  if (!table) return undefined;
  let current: TomlValue | undefined = table;
  for (const key of path) {
    if (!current || typeof current !== "object" || Array.isArray(current)) {
      return undefined;
    }
    current = (current as TomlTable)[key];
  }
  if (typeof current === "string") return current;
  if (typeof current === "number" || typeof current === "boolean") {
    return String(current);
  }
  // license = { text = "MIT" }
  if (current && typeof current === "object" && !Array.isArray(current)) {
    const obj = current as TomlTable;
    if (typeof obj["text"] === "string") return obj["text"];
    if (typeof obj["file"] === "string") return undefined;
  }
  return undefined;
}
