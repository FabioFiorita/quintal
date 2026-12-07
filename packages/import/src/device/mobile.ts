import { Directory, File, Paths } from "expo-file-system";
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import { Platform, Settings } from "react-native";
import type {
  OldAppData,
  OldDatabaseFile,
  OldFileContents,
  OldFiles,
  OldRow,
} from "./old-app-data.ts";

const companions = ["", "-wal", "-shm"] as const;

const settingsWitness = "AppleLanguages";

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;

function oldAppFolder(group: string | undefined) {
  if (group === undefined) {
    return new Directory(Paths.document.parentDirectory, "Library", "Application Support");
  }
  const shared = Paths.appleSharedContainers[group];
  return shared && new Directory(shared, "Library", "Application Support");
}

async function readTables(
  database: SQLiteDatabase,
  tables: OldDatabaseFile["tables"],
): Promise<OldFileContents> {
  const contents: Record<string, readonly OldRow[]> = {};
  for (const [table, wanted] of Object.entries(tables)) {
    const columns = await database.getAllAsync<{ name: string }>(
      `PRAGMA table_info(${quoted(table)})`,
    );
    if (columns.length === 0) {
      contents[table] = [];
      continue;
    }
    const present = new Set(columns.map(({ name }) => name));
    const chosen = wanted.filter((column) => present.has(column));
    const list = chosen.length === 0 ? "1" : chosen.map(quoted).join(", ");
    const rows = await database.getAllAsync<OldRow>(`SELECT ${list} FROM ${quoted(table)}`);
    contents[table] = chosen.length === 0 ? rows.map(() => ({})) : rows;
  }
  return contents;
}

async function readCopy(source: File, file: OldDatabaseFile, newId: () => string) {
  const copy = new Directory(Paths.cache, `old-app-${newId()}`);
  copy.create({ intermediates: true });
  try {
    for (const suffix of companions) {
      const part = new File(source.parentDirectory, `${file.name}${suffix}`);
      if (part.exists) await part.copy(new File(copy, `${file.name}${suffix}`));
    }
    const database = await openDatabaseAsync(file.name, { useNewConnection: true }, copy.uri);
    try {
      return await readTables(database, file.tables);
    } finally {
      await database.closeAsync();
    }
  } finally {
    copy.delete();
  }
}

export function createPhoneOldAppData({ newId }: { newId: () => string }): OldAppData {
  return {
    async read(files) {
      const found: Record<string, OldFileContents | null> = {};
      for (const file of files) {
        const folder = Platform.OS === "ios" ? oldAppFolder(file.group) : undefined;
        const source = folder && new File(folder, file.name);
        found[file.name] = source?.exists ? await readCopy(source, file, newId) : null;
      }
      return found as OldFiles;
    },
    async settings(keys) {
      if (Platform.OS !== "ios" || Settings.get(settingsWitness) == null) return null;
      return Object.fromEntries(keys.map((key) => [key, Settings.get(key) ?? null]));
    },
  };
}
