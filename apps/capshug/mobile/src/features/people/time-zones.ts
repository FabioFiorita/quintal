import type { Locale } from "@capshug/i18n";

const cities: Readonly<Record<string, string | Readonly<Record<Locale, string>>>> = {
  "America/Sao_Paulo": "São Paulo",
  "America/Manaus": "Manaus",
  "America/Cuiaba": "Cuiabá",
  "America/Fortaleza": "Fortaleza",
  "America/Rio_Branco": "Rio Branco",
  "America/Noronha": "Fernando de Noronha",
  "America/Argentina/Buenos_Aires": "Buenos Aires",
  "America/Santiago": "Santiago",
  "America/Bogota": "Bogotá",
  "America/Lima": "Lima",
  "America/Mexico_City": { en: "Mexico City", "pt-BR": "Cidade do México" },
  "America/New_York": { en: "New York", "pt-BR": "Nova York" },
  "America/Chicago": "Chicago",
  "America/Denver": "Denver",
  "America/Los_Angeles": "Los Angeles",
  "America/Toronto": "Toronto",
  "Atlantic/Azores": { en: "Azores", "pt-BR": "Açores" },
  "Atlantic/Cape_Verde": { en: "Cape Verde", "pt-BR": "Cabo Verde" },
  "Europe/Lisbon": { en: "Lisbon", "pt-BR": "Lisboa" },
  "Europe/London": { en: "London", "pt-BR": "Londres" },
  "Europe/Dublin": "Dublin",
  "Europe/Madrid": { en: "Madrid", "pt-BR": "Madri" },
  "Europe/Paris": "Paris",
  "Europe/Berlin": { en: "Berlin", "pt-BR": "Berlim" },
  "Europe/Rome": { en: "Rome", "pt-BR": "Roma" },
  "Africa/Luanda": "Luanda",
  "Africa/Maputo": "Maputo",
  "Africa/Johannesburg": { en: "Johannesburg", "pt-BR": "Joanesburgo" },
  "Asia/Dubai": "Dubai",
  "Asia/Kolkata": { en: "Kolkata", "pt-BR": "Calcutá" },
  "Asia/Singapore": { en: "Singapore", "pt-BR": "Singapura" },
  "Asia/Hong_Kong": "Hong Kong",
  "Asia/Tokyo": { en: "Tokyo", "pt-BR": "Tóquio" },
  "Australia/Sydney": "Sydney",
  "Pacific/Auckland": "Auckland",
};

export function cityOf(timeZone: string, locale: Locale) {
  const city = cities[timeZone];
  if (city === undefined) return timeZone.split("/").at(-1)!.replaceAll("_", " ");
  return typeof city === "string" ? city : city[locale];
}

export function timeZoneChoices(current: readonly string[], locale: Locale) {
  return [...new Set([...current, ...Object.keys(cities)])]
    .map((timeZone) => ({ timeZone, city: cityOf(timeZone, locale) }))
    .sort((a, b) => a.city.localeCompare(b.city, locale));
}
