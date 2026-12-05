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
