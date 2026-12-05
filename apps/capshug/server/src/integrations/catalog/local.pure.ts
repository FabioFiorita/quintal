import {
  anvisaLeafletUrl,
  catalogKey,
  nameSearch,
  type CatalogMatch,
  type Leaflet,
  type MedicineCatalog,
} from "./catalog.pure.ts";

export interface CatalogEntry extends CatalogMatch {
  readonly name: string;
}

export const losartanaInCatalog = {
  name: "Losartana Potássica",
  activeIngredient: "losartana",
  catalogCode: "105830828",
} as const satisfies CatalogEntry;

function bytewise(first: string, second: string) {
  if (first === second) return 0;
  return first < second ? -1 : 1;
}

function byNameThenCode(first: CatalogEntry, second: CatalogEntry) {
  return (
    bytewise(catalogKey(first.name), catalogKey(second.name)) ||
    bytewise(first.catalogCode, second.catalogCode)
  );
}

function find(entries: readonly CatalogEntry[], query: string) {
  const search = nameSearch(query);
  const sorted = [...entries].sort(byNameThenCode);
  for (const name of search.names) {
    const found = sorted.find((entry) => catalogKey(entry.name) === name);
    if (found) return found;
  }
  const { startOfName } = search;
  if (startOfName === null) return undefined;
  const starting = sorted.filter((entry) => catalogKey(entry.name).startsWith(startOfName));
  const [first] = starting;
  return first && starting.every((entry) => entry.activeIngredient.includes(first.activeIngredient))
    ? first
    : undefined;
}

export function createLocalCatalog(entries: readonly CatalogEntry[] = [losartanaInCatalog]) {
  const local = {
    entries: [...entries],
    unreachable: false,
    searched: [] as string[],
    catalog: {
      async match(name): Promise<CatalogMatch | null> {
        local.searched.push(name);
        if (local.unreachable) return null;
        const found = find(local.entries, name);
        return found
          ? { activeIngredient: found.activeIngredient, catalogCode: found.catalogCode }
          : null;
      },
      async leaflet(catalogCode): Promise<Leaflet | null> {
        if (local.unreachable) return null;
        const found = local.entries.find((entry) => entry.catalogCode === catalogCode);
        return found
          ? {
              leafletUrl: anvisaLeafletUrl(found.catalogCode),
              activeIngredient: found.activeIngredient,
            }
          : null;
      },
    } satisfies MedicineCatalog,
    add(entry: CatalogEntry) {
      local.entries.push(entry);
    },
    reset() {
      local.entries = [...entries];
      local.unreachable = false;
      local.searched.length = 0;
    },
  };
  return local;
}

export type LocalCatalog = ReturnType<typeof createLocalCatalog>;
