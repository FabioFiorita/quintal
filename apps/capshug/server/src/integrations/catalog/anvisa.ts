import {
  anvisaLeafletUrl,
  isAnvisaRegistration,
  type CatalogMatch,
  type MedicineCatalog,
} from "./catalog.pure.ts";

const noMatchSourceYet = async (_name: string): Promise<CatalogMatch | null> => null;

export function anvisaCatalog(): MedicineCatalog {
  return {
    match: noMatchSourceYet,
    async leaflet(catalogCode) {
      if (!isAnvisaRegistration(catalogCode)) return null;
      return { leafletUrl: anvisaLeafletUrl(catalogCode), activeIngredient: null };
    },
  };
}
