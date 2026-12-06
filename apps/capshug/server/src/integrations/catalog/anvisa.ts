import {
  anvisaLeafletUrl,
  isAnvisaRegistration,
  nameSearch,
  readableName,
  searchedWords,
  startingFirst,
  suggestedStart,
  suggestionsGiven,
  type MedicineCatalog,
} from "./catalog.pure.ts";
import type { AnvisaCatalogStore } from "./store.ts";

async function firstSharingItsIngredient(store: AnvisaCatalogStore, startOfName: string) {
  const first = await store.firstByStartOfName(startOfName);
  if (first === null) return null;
  return (await store.startsAnotherIngredient(startOfName, first.activeIngredient)) ? null : first;
}

export function anvisaCatalog(store: AnvisaCatalogStore): MedicineCatalog {
  return {
    async match(name) {
      const search = nameSearch(name);
      const found =
        (await store.findByName(search.names)) ??
        (search.startOfName === null
          ? null
          : await firstSharingItsIngredient(store, search.startOfName));
      return found
        ? { activeIngredient: found.activeIngredient, catalogCode: found.registrationNumber }
        : null;
    },
    async leaflet(catalogCode) {
      if (!isAnvisaRegistration(catalogCode)) return null;
      const stored = await store.find(catalogCode.slice(0, 9));
      return {
        leafletUrl: anvisaLeafletUrl(catalogCode),
        activeIngredient: stored?.activeIngredient ?? null,
      };
    },
    async suggest(typed) {
      const start = suggestedStart(typed);
      if (start === null) return [];
      const starting = await store.firstOfEachNameFrom(start, suggestionsGiven);
      const searched = searchedWords(start);
      const found =
        starting.length === suggestionsGiven || searched.length === 0
          ? starting
          : startingFirst(
              starting,
              await store.firstOfEachNameWithWords(searched, suggestionsGiven),
              (medicine) => medicine.normalizedName,
            );
      return found.map((medicine) => ({
        name: readableName(medicine.name),
        activeIngredient: medicine.activeIngredient,
        catalogCode: medicine.registrationNumber,
      }));
    },
  };
}
