import {
  anvisaLeafletUrl,
  catalogKey,
  catalogWords,
  nameSearch,
  rxTermsNames,
  isAnvisaRegistration,
  readableName,
  searchedWords,
  startingFirst,
  suggestedStart,
  suggestionsGiven,
  type CatalogMatch,
  type SuggestedMedicine,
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

export const catalogSample: readonly CatalogEntry[] = [
  losartanaInCatalog,
  {
    name: "Tylenol (Oral Pill)",
    activeIngredient: "acetaminophen",
    catalogCode: "rxterms:1187315",
  },
  {
    name: "LOSARTANA POTÁSSICA + HIDROCLOROTIAZIDA",
    activeIngredient: "losartana potássica, hidroclorotiazida",
    catalogCode: "167730537",
  },
  { name: "DIPIRONA SÓDICA", activeIngredient: "dipirona monoidratada", catalogCode: "105730313" },
  { name: "NOVALGINA", activeIngredient: "dipirona monoidratada", catalogCode: "183260007" },
  {
    name: "CLORIDRATO DE METFORMINA",
    activeIngredient: "cloridrato de metformina",
    catalogCode: "105830421",
  },
  { name: "GLIFAGE XR", activeIngredient: "cloridrato de metformina", catalogCode: "103650127" },
  { name: "OMEPRAZOL", activeIngredient: "omeprazol", catalogCode: "105730284" },
  { name: "SINVASTATINA", activeIngredient: "sinvastatina", catalogCode: "105830411" },
  { name: "TYLENOL", activeIngredient: "paracetamol", catalogCode: "157211214" },
  { name: "VITAMINA D", activeIngredient: "colecalciferol", catalogCode: "114620001" },
];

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

function firstOfEachName(entries: readonly CatalogEntry[], named: (key: string) => boolean) {
  const firsts = new Map<string, CatalogEntry>();
  for (const entry of [...entries].sort(byNameThenCode)) {
    const key = catalogKey(entry.name);
    if (named(key) && !firsts.has(key)) firsts.set(key, entry);
  }
  return [...firsts.values()].slice(0, suggestionsGiven);
}

function hasWordsStartingWith(key: string, searched: readonly string[]) {
  const words = catalogWords(key);
  return searched.every((start) => words.some((word) => word.startsWith(start)));
}

function suggestions(entries: readonly CatalogEntry[], start: string) {
  const starting = firstOfEachName(entries, (key) => key.startsWith(start));
  const searched = searchedWords(start);
  if (starting.length === suggestionsGiven || searched.length === 0) return starting;
  const containing = firstOfEachName(entries, (key) => hasWordsStartingWith(key, searched));
  return startingFirst(starting, containing, (entry) => catalogKey(entry.name));
}

export function createLocalCatalog(entries: readonly CatalogEntry[] = [losartanaInCatalog]) {
  function inRegion(region: string) {
    return local.entries.filter((entry) =>
      region === "US"
        ? entry.catalogCode.startsWith("rxterms:")
        : region === "BR" && !entry.catalogCode.startsWith("rxterms:"),
    );
  }
  const local = {
    entries: [...entries],
    unreachable: false,
    searched: [] as string[],
    catalog: {
      async match(
        name,
        region = "BR",
        strength?: string | null,
        form?: string | null,
      ): Promise<CatalogMatch | null> {
        const query = [name, strength].join(" ").trim();
        local.searched.push(query);
        if (local.unreachable) return null;
        const entries = inRegion(region);
        const found =
          region === "US"
            ? entries.find((entry) => rxTermsNames(name, form).includes(catalogKey(entry.name)))
            : find(entries, query);
        return found
          ? { activeIngredient: found.activeIngredient, catalogCode: found.catalogCode }
          : null;
      },
      async leaflet(catalogCode): Promise<Leaflet | null> {
        if (local.unreachable || !isAnvisaRegistration(catalogCode)) return null;
        const found = local.entries.find((entry) => entry.catalogCode === catalogCode);
        return found
          ? {
              leafletUrl: anvisaLeafletUrl(found.catalogCode),
              activeIngredient: found.activeIngredient,
            }
          : null;
      },
      async suggest(typed, region = "BR"): Promise<SuggestedMedicine[]> {
        const start = suggestedStart(typed);
        if (local.unreachable || start === null) return [];
        return suggestions(inRegion(region), start).map((entry) => ({
          name: readableName(entry.name),
          activeIngredient: entry.activeIngredient,
          catalogCode: entry.catalogCode,
        }));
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
