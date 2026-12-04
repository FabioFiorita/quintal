export function getLocales() {
  return [{ languageTag: "en-US", languageCode: "en", regionCode: "US", currencyCode: "USD" }];
}

export function getCalendars() {
  return [{ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, uses24hourClock: false }];
}
