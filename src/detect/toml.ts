/**
 * Dependency-free TOML reader covering the subset used by Cargo.toml and
 * pyproject.toml: tables, arrays of tables, dotted and quoted keys, strings
 * (including multi-line), multi-line arrays, and inline tables.
 */

export type TomlValue =
  | string
  | number
  | boolean
  | TomlValue[]
  | { [key: string]: TomlValue };

export type TomlTable = { [key: string]: TomlValue };

function newTable(): TomlTable {
  return Object.create(null) as TomlTable;
}

function isTable(value: TomlValue | undefined): value is TomlTable {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const ESCAPES: Record<string, string> = {
  n: "\n",
  t: "\t",
  r: "\r",
  b: "\b",
  f: "\f",
  '"': '"',
  "\\": "\\",
};

function unescape(value: string): string {
  return value.replace(/\\(u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|.)/g, (all, seq: string) => {
    if (seq.length > 1) {
      const code = parseInt(seq.slice(1), 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : all;
    }
    return ESCAPES[seq] ?? all;
  });
}

/** Split a key path on dots outside quotes and unquote each segment. */
function splitKey(raw: string): string[] {
  const parts: string[] = [];
  let current = "";
  let quote: string | undefined;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (quote) {
      if (ch === "\\" && quote === '"') {
        current += raw[++i] ?? "";
      } else if (ch === quote) {
        quote = undefined;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current = current.trim();
    } else if (ch === ".") {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current.trim());
  return parts;
}

class Reader {
  pos = 0;
  constructor(readonly src: string) {}

  get done(): boolean {
    return this.pos >= this.src.length;
  }

  peek(offset = 0): string {
    return this.src[this.pos + offset] ?? "";
  }

  skipSpace(): void {
    while (this.peek() === " " || this.peek() === "\t") this.pos++;
  }

  skipComment(): void {
    if (this.peek() !== "#") return;
    while (!this.done && this.peek() !== "\n") this.pos++;
  }

  skipBlank(): void {
    for (;;) {
      this.skipSpace();
      this.skipComment();
      if (this.peek() !== "\n") return;
      this.pos++;
    }
  }

  skipLine(): void {
    while (!this.done && this.peek() !== "\n") this.pos++;
  }

  readKey(): string | undefined {
    const start = this.pos;
    let quote: string | undefined;
    while (!this.done && this.peek() !== "\n") {
      const ch = this.peek();
      if (quote) {
        if (ch === "\\" && quote === '"') this.pos++;
        else if (ch === quote) quote = undefined;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === "=") {
        const key = this.src.slice(start, this.pos).trim();
        this.pos++;
        return key;
      } else if (ch === "#" || ch === "}" || ch === ",") {
        break;
      }
      this.pos++;
    }
    this.pos = start;
    return undefined;
  }

  readString(): string {
    const quote = this.peek();
    const triple = quote.repeat(3);
    if (this.src.startsWith(triple, this.pos)) {
      this.pos += 3;
      if (this.peek() === "\n") this.pos++;
      let end = this.src.indexOf(triple, this.pos);
      if (end === -1) end = this.src.length;
      let raw = this.src.slice(this.pos, end);
      this.pos = Math.min(this.src.length, end + 3);
      if (quote === '"') raw = unescape(raw.replace(/\\[ \t]*\n\s*/g, ""));
      return raw;
    }
    this.pos++;
    const start = this.pos;
    while (!this.done && this.peek() !== quote && this.peek() !== "\n") {
      if (this.peek() === "\\" && quote === '"') this.pos++;
      this.pos++;
    }
    const raw = this.src.slice(start, this.pos);
    if (this.peek() === quote) this.pos++;
    return quote === '"' ? unescape(raw) : raw;
  }

  readArray(): TomlValue[] {
    this.pos++;
    const items: TomlValue[] = [];
    while (!this.done) {
      this.skipBlank();
      if (this.peek() === "]") {
        this.pos++;
        break;
      }
      if (this.peek() === ",") {
        this.pos++;
        continue;
      }
      if (this.done) break;
      const before = this.pos;
      items.push(this.readValue());
      if (this.pos === before) this.pos++;
    }
    return items;
  }

  readInlineTable(): TomlTable {
    this.pos++;
    const table = newTable();
    while (!this.done) {
      this.skipBlank();
      if (this.peek() === "}") {
        this.pos++;
        break;
      }
      if (this.peek() === ",") {
        this.pos++;
        continue;
      }
      const key = this.readKey();
      if (key === undefined) {
        this.skipLine();
        break;
      }
      setPath(table, splitKey(key), this.readValue());
    }
    return table;
  }

  readValue(): TomlValue {
    this.skipSpace();
    const ch = this.peek();
    if (ch === '"' || ch === "'") return this.readString();
    if (ch === "[") return this.readArray();
    if (ch === "{") return this.readInlineTable();
    const start = this.pos;
    while (!this.done && !",]}#\n".includes(this.peek())) this.pos++;
    const raw = this.src.slice(start, this.pos).trim();
    if (raw === "true") return true;
    if (raw === "false") return false;
    const numeric = raw.replace(/_/g, "");
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(numeric)) return Number(numeric);
    return raw;
  }
}

function ensureTable(root: TomlTable, path: string[]): TomlTable {
  let current = root;
  for (const part of path) {
    let next = current[part];
    if (Array.isArray(next)) next = next[next.length - 1];
    if (!isTable(next)) {
      next = newTable();
      current[part] = next;
    }
    current = next;
  }
  return current;
}

function setPath(target: TomlTable, path: string[], value: TomlValue): void {
  ensureTable(target, path.slice(0, -1))[path[path.length - 1]!] = value;
}

/** Parse a TOML document into nested tables. */
export function parseToml(source: string): TomlTable {
  const root = newTable();
  let current = root;
  const reader = new Reader(source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n"));

  while (!reader.done) {
    reader.skipBlank();
    if (reader.done) break;

    if (reader.peek() === "[") {
      const start = reader.pos;
      reader.skipLine();
      const header = reader.src.slice(start, reader.pos);
      const array = header.match(/^\[\[(.+?)\]\]/);
      const table = header.match(/^\[(.+?)\]/);
      if (array) {
        const path = splitKey(array[1]!);
        const parent = ensureTable(root, path.slice(0, -1));
        const key = path[path.length - 1]!;
        const entry = newTable();
        const existing = parent[key];
        if (Array.isArray(existing)) existing.push(entry);
        else parent[key] = [entry];
        current = entry;
      } else if (table) {
        current = ensureTable(root, splitKey(table[1]!));
      }
      continue;
    }

    const key = reader.readKey();
    if (key !== undefined) setPath(current, splitKey(key), reader.readValue());
    reader.skipLine();
  }

  return root;
}

/** Read any nested value from a TOML table. */
export function tomlValue(
  table: TomlTable | undefined,
  ...path: string[]
): TomlValue | undefined {
  let current: TomlValue | undefined = table;
  for (const key of path) {
    if (!isTable(current)) return undefined;
    current = current[key];
  }
  return current;
}

/** Read a nested string value from a TOML table. */
export function tomlString(
  table: TomlTable | undefined,
  ...path: string[]
): string | undefined {
  const current = tomlValue(table, ...path);
  if (typeof current === "string") return current;
  if (typeof current === "number" || typeof current === "boolean") {
    return String(current);
  }
  // license = { text = "MIT" }
  if (isTable(current) && typeof current["text"] === "string") {
    return current["text"];
  }
  return undefined;
}
