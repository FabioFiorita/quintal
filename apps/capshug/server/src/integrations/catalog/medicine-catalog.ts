import {
  anvisaLeafletUrl,
  isAnvisaRegistration,
  nameSearch,
  rxTermsNames,
  readableName,
  searchedWords,
  startingFirst,
  suggestedStart,
  suggestionsGiven,
  type MedicineCatalog,
} from "./catalog.pure.ts";
import type { AnvisaCatalogStore, rxTermsStore } from "./store.ts";

async function firstSharingItsIngredient(store: AnvisaCatalogStore, startOfName: string) {
  const first = await store.firstByStartOfName(startOfName);
  if (first === null) return null;
  return (await store.startsAnotherIngredient(startOfName, first.activeIngredient)) ? null : first;
}

export function medicineCatalog(
  store: AnvisaCatalogStore,
  us: ReturnType<typeof rxTermsStore>,
): MedicineCatalog {
  return {
    async match(name, region = "BR", strength, form) {
      if (region === "US") {
        const found = await us.findByName(rxTermsNames(name, form));
        return found
          ? {
              activeIngredient: found.activeIngredient,
              catalogCode: "rxterms:" + found.code,
            }
          : null;
      }
      if (region !== "BR") return null;
      const search = nameSearch([name, strength].join(" "));
      const found =
        (await store.findByName(search.names)) ??
        (search.startOfName === null
          ? null
          : await firstSharingItsIngredient(store, search.startOfName));
      return found ? { activeIngredient: found.activeIngredient, catalogCode: found.code } : null;
    },
    async leaflet(catalogCode) {
      if (!isAnvisaRegistration(catalogCode)) return null;
      const stored = await store.find(catalogCode.slice(0, 9));
      return {
        leafletUrl: anvisaLeafletUrl(catalogCode),
        activeIngredient: stored?.activeIngredient ?? null,
      };
    },
    async suggest(typed, region = "BR") {
      if (region !== "US" && region !== "BR") return [];
      const source = region === "US" ? us : store;
      const start = suggestedStart(typed);
      if (start === null) return [];
      const starting = await source.firstOfEachNameFrom(start, suggestionsGiven);
      const searched = searchedWords(start);
      const found =
        starting.length === suggestionsGiven || searched.length === 0
          ? starting
          : startingFirst(
              starting,
              await source.firstOfEachNameWithWords(searched, suggestionsGiven),
              (medicine) => medicine.normalizedName,
            );
      return found.map((medicine) => ({
        name: readableName(medicine.name),
        activeIngredient: medicine.activeIngredient,
        catalogCode: region === "US" ? "rxterms:" + medicine.code : medicine.code,
      }));
    },
  };
}
