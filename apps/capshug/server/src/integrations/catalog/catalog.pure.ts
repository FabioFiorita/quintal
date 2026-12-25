export interface CatalogMatch {
  readonly activeIngredient: string;
  readonly catalogCode: string;
}

export interface Leaflet {
  readonly leafletUrl: string;
  readonly activeIngredient: string | null;
}

export interface SuggestedMedicine extends CatalogMatch {
  readonly name: string;
}

export interface MedicineCatalog {
  match(
    name: string,
    region?: string,
    strength?: string | null,
    form?: string | null,
  ): Promise<CatalogMatch | null>;
  leaflet(catalogCode: string): Promise<Leaflet | null>;
  suggest(typed: string, region?: string): Promise<SuggestedMedicine[]>;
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

export const suggestionsGiven = 6;
const shortestSuggestedStart = 2;

export function suggestedStart(typed: string) {
  const start = catalogKey(typed);
  return start.length < shortestSuggestedStart ? null : start;
}

export function catalogWords(key: string) {
  return [...new Set(key.match(/[a-z0-9]+/g))];
}

export function searchedWords(start: string) {
  return catalogWords(start).slice(0, wordsSearched);
}

export function startingFirst<Medicine>(
  starting: readonly Medicine[],
  containing: readonly Medicine[],
  nameOf: (medicine: Medicine) => string,
) {
  const byName = new Map<string, Medicine>();
  for (const medicine of [...starting, ...containing]) {
    if (!byName.has(nameOf(medicine))) byName.set(nameOf(medicine), medicine);
  }
  return [...byName.values()].slice(0, suggestionsGiven);
}

const joiningWords = new Set(["com", "da", "das", "de", "do", "dos", "e", "em", "para"]);

export function readableName(name: string) {
  if (name !== name.toLocaleUpperCase("pt-BR")) return name;
  const words = name.toLocaleLowerCase("pt-BR").split(" ");
  return words
    .map((word, index) => {
      if (/\d/.test(word)) return word.toLocaleUpperCase("pt-BR");
      if (index > 0 && index < words.length - 1 && joiningWords.has(word)) return word;
      return word.replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase("pt-BR"));
    })
    .join(" ");
}

const rxTermsRoutes = new Map([
  ["pill", "oral pill"],
  ["capsule", "oral pill"],
  ["injection", "injectable"],
  ["liquid", "oral liquid"],
  ["inhaler", "inhalant"],
  ["patch", "transdermal"],
  ["cream", "topical"],
]);

export function rxTermsNames(name: string, form?: string | null) {
  const key = catalogKey(name);
  const route = form ? rxTermsRoutes.get(form) : undefined;
  return route ? [key, `${key} (${route})`] : [key];
}
