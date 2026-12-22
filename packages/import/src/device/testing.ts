import { readFile, writeFile } from "node:fs/promises";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";
import { savedFlag, type OldAppData, type OldRow, type OldSettings } from "./old-app-data.ts";

export interface OldDatabaseFixture {
  readonly name: string;
  readonly schema: string;
  readonly tables: Readonly<Record<string, readonly OldRow[]>>;
}

export interface OldAppSetup {
  readonly files: readonly OldDatabaseFixture[];
  readonly settings: OldSettings;
  readonly unreadable?: readonly string[];
}

export type OldAppPhone = (setup: OldAppSetup) => OldAppData | Promise<OldAppData>;

const schema = `
  CREATE TABLE "things" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "name" TEXT NOT NULL,
    "color" INTEGER,
    "value" REAL NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE "notes" ("id" TEXT PRIMARY KEY NOT NULL, "text" TEXT) STRICT;
`;

const things: OldRow[] = [
  { id: "a1", name: "Groceries", color: 0xff3b30ff, value: -2.5 },
  { id: "b2", name: "Trip", color: null, value: 0 },
];

const main = { name: "Main.db", schema, tables: { things, notes: [] } };

export function testOldAppData(phone: OldAppPhone) {
  test("finds nothing when the old app's file isn't on this phone", async () => {
    const data = await phone({ files: [], settings: {} });
    await expect(data.read([{ name: "Main.db", tables: { things: ["id"] } }])).resolves.toEqual({
      "Main.db": null,
    });
  });

  test("reads each table's asked-for columns with SQLite's values, and leaves out columns the file lacks", async () => {
    const data = await phone({ files: [main], settings: {} });
    const read = await data.read([
      { name: "Main.db", tables: { things: ["id", "name", "color", "value", "added_later"] } },
    ]);
    expect(read["Main.db"]?.things).toEqual(things);
    expect(read["Main.db"]?.things?.[0]).not.toHaveProperty("added_later");
  });

  test("a table the file lacks reads as no rows", async () => {
    const data = await phone({ files: [main], settings: {} });
    const read = await data.read([
      { name: "Main.db", tables: { notes: ["id"], earned_badges: ["id", "kind"] } },
    ]);
    expect(read["Main.db"]).toEqual({ notes: [], earned_badges: [] });
  });

  test("reads a second file beside the first, or null when only the first is there", async () => {
    const side = { name: ".Side.sqlite", schema, tables: { things: [things[1]!], notes: [] } };
    const both = await phone({ files: [main, side], settings: {} });
    const asked = [
      { name: "Main.db", tables: { things: ["id"] } },
      { name: ".Side.sqlite", tables: { things: ["id"] } },
    ];
    await expect(both.read(asked)).resolves.toEqual({
      "Main.db": { things: [{ id: "a1" }, { id: "b2" }] },
      ".Side.sqlite": { things: [{ id: "b2" }] },
    });
    const one = await phone({ files: [main], settings: {} });
    await expect(one.read(asked)).resolves.toMatchObject({ ".Side.sqlite": null });
  });

  test("a file that is there but can't be read fails, rather than reading as empty", async () => {
    const data = await phone({ files: [main], settings: {}, unreadable: ["Main.db"] });
    await expect(data.read([{ name: "Main.db", tables: { things: ["id"] } }])).rejects.toThrow();
  });

  test("reads the old app's saved flags, and says when the settings can't be read at all", async () => {
    const data = await phone({
      files: [],
      settings: { has_migrated: true, has_seen_offer: 1, other: "x" },
    });
    const settings = await data.settings(["has_migrated", "has_seen_offer", "never_set"]);
    expect(settings).toEqual({ has_migrated: true, has_seen_offer: 1, never_set: null });
    expect(settings && savedFlag(settings, "has_migrated")).toBe(true);
    expect(settings && savedFlag(settings, "has_seen_offer")).toBe(true);
    expect(settings && savedFlag(settings, "never_set")).toBe(false);
    const unreadable = await phone({ files: [], settings: null });
    await expect(unreadable.settings(["has_migrated"])).resolves.toBeNull();
  });
}

function bind(value: OldRow[string] | undefined) {
  return value === undefined ? null : value;
}

export function writeOldDatabase(
  folder: string,
  fixture: OldDatabaseFixture,
  { functions = {} }: { functions?: Record<string, () => string | number> } = {},
) {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, fixture.name);
  const database = new DatabaseSync(path);
  for (const [name, run] of Object.entries(functions)) database.function(name, run);
  database.exec("PRAGMA journal_mode = WAL; PRAGMA wal_autocheckpoint = 0;");
  database.exec(fixture.schema);
  for (const [table, rows] of Object.entries(fixture.tables)) {
    for (const row of rows) {
      const columns = Object.keys(row);
      const sql = `INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`;
      database.prepare(sql).run(...columns.map((column) => bind(row[column])));
    }
  }
  return {
    path,
    abandon() {
      for (const suffix of ["", "-wal", "-shm"]) {
        if (existsSync(`${path}${suffix}`)) {
          copyFileSync(`${path}${suffix}`, `${path}${suffix}.left`);
        }
      }
      database.close();
      for (const suffix of ["", "-wal", "-shm"]) {
        rmSync(`${path}${suffix}`, { force: true });
        if (existsSync(`${path}${suffix}.left`)) {
          copyFileSync(`${path}${suffix}.left`, `${path}${suffix}`);
          rmSync(`${path}${suffix}.left`);
        }
      }
    },
  };
}

export function phoneContainer() {
  const root = mkdtempSync(join(tmpdir(), "old-app-phone-"));
  const container = {
    root,
    documents: join(root, "Documents"),
    applicationSupport: join(root, "Library", "Application Support"),
    appGroup: (group: string) => join(root, "AppGroups", group, "Library", "Application Support"),
    cache: join(root, "Library", "Caches"),
    remove: () => rmSync(root, { recursive: true, force: true }),
    snapshot(folder: string): Record<string, string> {
      if (!existsSync(folder)) return {};
      return Object.fromEntries(
        readdirSync(folder, { recursive: true, encoding: "utf8" }).map((name) => {
          const path = join(folder, name);
          return [name, statSync(path).isFile() ? readFileSync(path).toString("base64") : "folder"];
        }),
      );
    },
  };
  mkdirSync(container.documents, { recursive: true });
  mkdirSync(container.cache, { recursive: true });
  return container;
}

const pathOf = (uri: string) => (uri.startsWith("file:") ? fileURLToPath(uri) : uri);

function joined(parts: readonly (string | { uri: string })[]) {
  return parts
    .map((part) => (typeof part === "string" ? part : pathOf(part.uri)))
    .reduce((path, part) => (path === "" ? part : join(path, part)), "");
}

export function fileSystemOnDisk(root: () => string) {
  class Entry {
    readonly path: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.path = joined(parts);
    }
    get uri() {
      return pathToFileURL(this.path).href;
    }
    get parentDirectory() {
      return new Directory(dirname(this.path));
    }
  }
  class File extends Entry {
    get exists() {
      return existsSync(this.path) && statSync(this.path).isFile();
    }
    async copy(destination: { uri: string }) {
      const bytes = await readFile(this.path);
      await writeFile(pathOf(destination.uri), bytes);
    }
  }
  class Directory extends Entry {
    get exists() {
      return existsSync(this.path) && statSync(this.path).isDirectory();
    }
    create() {
      mkdirSync(this.path, { recursive: true });
    }
    delete() {
      rmSync(this.path, { recursive: true, force: true });
    }
  }
  const Paths = {
    get document() {
      return new Directory(root(), "Documents");
    },
    get cache() {
      return new Directory(root(), "Library", "Caches");
    },
    get appleSharedContainers(): Record<string, Directory> {
      return new Proxy(
        {},
        { get: (_, group) => new Directory(root(), "AppGroups", String(group)) },
      );
    },
  };
  return { File, Directory, Paths };
}

export function sqliteOnNode() {
  return {
    async openDatabaseAsync(name: string, _options: unknown, directory: string) {
      const database = new DatabaseSync(join(pathOf(directory), name));
      return {
        async getAllAsync<Row>(sql: string) {
          return database.prepare(sql).all() as Row[];
        },
        async closeAsync() {
          database.close();
        },
      };
    },
  };
}
