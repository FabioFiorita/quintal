import {
  anvisaLeafletUrl,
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

function plain(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function names(query: string, entry: CatalogEntry) {
  const product = plain(entry.name);
  return query === product || query.startsWith(`${product} `);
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
        const query = plain(name);
        const found = local.entries.find((entry) => names(query, entry));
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
