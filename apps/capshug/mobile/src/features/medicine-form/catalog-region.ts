import { getLocales } from "expo-localization";

export function catalogRegion() {
  const region = getLocales()[0]?.regionCode;
  return region && /^[A-Z]{2}$/.test(region) ? region : "ZZ";
}
