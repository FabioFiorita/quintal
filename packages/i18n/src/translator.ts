import { createInstance, type TFunction } from "i18next";
import { locales, type Locale } from "./locales.ts";

export type Translate = TFunction<"translation">;

export function createTranslator(
  wording: Readonly<Record<Locale, Readonly<Record<string, string>>>>,
) {
  const instances = new Map<Locale, Translate>();
  return (locale: Locale): Translate => {
    const ready = instances.get(locale);
    if (ready) return ready;
    const instance = createInstance();
    void instance.init({
      lng: locale,
      fallbackLng: "en",
      keySeparator: false,
      initAsync: false,
      resources: Object.fromEntries(
        locales.map((language) => [language, { translation: wording[language] }]),
      ),
      interpolation: { escapeValue: false },
    });
    instances.set(locale, instance.t);
    return instance.t;
  };
}
