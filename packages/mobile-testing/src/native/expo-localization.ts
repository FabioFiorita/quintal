const clock = { uses24hourClock: false };

export function setUses24hourClock(uses24hourClock: boolean) {
  clock.uses24hourClock = uses24hourClock;
}

export function getLocales() {
  return [{ languageTag: "en-US", languageCode: "en", regionCode: "US", currencyCode: "USD" }];
}

export function getCalendars() {
  return [
    {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      uses24hourClock: clock.uses24hourClock,
    },
  ];
}
