export interface CatalogMatch {
  readonly activeIngredient: string;
  readonly catalogCode: string;
}

export interface Leaflet {
  readonly leafletUrl: string;
  readonly activeIngredient: string | null;
}

export interface MedicineCatalog {
  match(name: string): Promise<CatalogMatch | null>;
  leaflet(catalogCode: string): Promise<Leaflet | null>;
}

const anvisaRegistration = /^\d{9}(?:\d{4})?$/;

export function isAnvisaRegistration(catalogCode: string) {
  return anvisaRegistration.test(catalogCode);
}

export function anvisaLeafletUrl(registration: string) {
  return `https://consultas.anvisa.gov.br/#/bulario/q/?numeroRegistro=${encodeURIComponent(registration)}`;
}

export function catalogKey(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

const wordsSearched = 8;

export interface NameSearch {
  readonly names: readonly string[];
  readonly startOfName: string | null;
}

export function nameSearch(query: string): NameSearch {
  const words = catalogKey(query).split(" ").filter(Boolean).slice(0, wordsSearched);
  const names = words.map((_, index) => words.slice(0, words.length - index).join(" "));
  const firstStrength = words.findIndex((word) => /\d/.test(word));
  const nameWords = firstStrength === -1 ? words : words.slice(0, firstStrength);
  return {
    names,
    startOfName: nameWords.length === 0 ? null : `${nameWords.join(" ")} `,
  };
}
