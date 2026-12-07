import type { OldAppData, OldFileContents, OldFiles, OldRow, OldSettings } from "./old-app-data.ts";

export interface OldAppFixture {
  readonly files: Readonly<Record<string, Readonly<Record<string, readonly OldRow[]>>>>;
  readonly settings: OldSettings;
  readonly unreadable?: readonly string[];
}

export const noOldApp: OldAppFixture = { files: {}, settings: {} };

function pick(row: OldRow, columns: readonly string[]): OldRow {
  return Object.fromEntries(columns.filter((column) => column in row).map((c) => [c, row[c]!]));
}

export function createLocalOldAppData(start: OldAppFixture = noOldApp) {
  let fixture = start;
  let reads = 0;
  const data: OldAppData = {
    async read(files) {
      reads += 1;
      const found: Record<string, OldFileContents | null> = {};
      for (const { name, tables } of files) {
        if (fixture.unreadable?.includes(name)) {
          throw new Error(`The old app's ${name} can't be read.`);
        }
        const file = fixture.files[name];
        found[name] = file
          ? Object.fromEntries(
              Object.entries(tables).map(([table, columns]) => [
                table,
                (file[table] ?? []).map((row) => pick(row, columns)),
              ]),
            )
          : null;
      }
      return found as OldFiles;
    },
    async settings(keys) {
      const { settings } = fixture;
      if (settings === null) return null;
      return Object.fromEntries(keys.map((key) => [key, settings[key] ?? null]));
    },
  };
  return {
    data,
    use(next: OldAppFixture) {
      fixture = next;
    },
    current: () => fixture,
    reads: () => reads,
  };
}

export type LocalOldAppData = ReturnType<typeof createLocalOldAppData>;

export interface ChoiceStorage {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
}

export const fromThisPhone = "this-phone";

export function createDevelopmentOldAppData<Phone extends string>({
  phone,
  fixtures,
  storage,
  key,
}: {
  phone: OldAppData;
  fixtures: Readonly<Record<Phone, OldAppFixture>>;
  storage: ChoiceStorage;
  key: string;
}) {
  const local = createLocalOldAppData();
  let chosen: Promise<Phone | typeof fromThisPhone> = Promise.resolve()
    .then(() => storage.getItem(key))
    .then((saved) =>
      saved !== null && Object.hasOwn(fixtures, saved) ? (saved as Phone) : fromThisPhone,
    )
    .catch(() => fromThisPhone);
  async function source() {
    const choice = await chosen;
    if (choice === fromThisPhone) return phone;
    local.use(fixtures[choice]);
    return local.data;
  }
  const data: OldAppData = {
    read: async (files) => (await source()).read(files),
    settings: async (keys) => (await source()).settings(keys),
  };
  return {
    data,
    choice: () => chosen,
    async choose(next: Phone | typeof fromThisPhone) {
      chosen = Promise.resolve(next);
      await storage.setItem(key, next);
    },
  };
}

export type DevelopmentOldAppData<Phone extends string> = ReturnType<
  typeof createDevelopmentOldAppData<Phone>
>;
