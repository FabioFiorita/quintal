import { writeTime } from "@capshug/i18n/dates";
import { getCalendars } from "expo-localization";
import { useSyncExternalStore } from "react";
import { useLanguage } from "../language.ts";
import { subscribeToAppReturns } from "./app-returns.ts";

function phoneUses24hourClock() {
  return getCalendars()[0]?.uses24hourClock ?? null;
}

export function useClock() {
  const { locale } = useLanguage();
  const uses24hourClock = useSyncExternalStore(
    subscribeToAppReturns,
    phoneUses24hourClock,
    phoneUses24hourClock,
  );
  return {
    uses24hourClock,
    writeTime: (time: string) => writeTime(locale, time, uses24hourClock),
  };
}
