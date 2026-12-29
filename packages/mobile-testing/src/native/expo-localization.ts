const clock = { uses24hourClock: false };

export function setUses24hourClock(uses24hourClock: boolean) {
  clock.uses24hourClock = uses24hourClock;
}

let regionCode: string | null = "US";

export function setRegionCode(region: string | null) {
  regionCode = region;
}

export function getLocales() {
  return [{ languageTag: "en-US", languageCode: "en", regionCode, currencyCode: "USD" }];
}

export function getCalendars() {
  return [
    {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      uses24hourClock: clock.uses24hourClock,
    },
  ];
}

export const useLocales = () => getLocales();
