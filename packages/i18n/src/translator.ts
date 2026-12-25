import { createInstance, type CustomTypeOptions, type TFunction } from "i18next";
import { locales, type Locale } from "./locales.ts";

export type Translate = TFunction<"translation">;

type Wording = Readonly<Record<string, string>>;

type AppWording = CustomTypeOptions extends { resources: { translation: infer Words } }
  ? Words
  : unknown;

type Placeholders<Sentence> = Sentence extends `${string}{{${infer Name}}}${infer Rest}`
  ? Name | Placeholders<Rest>
  : never;

export type WordsOfApp<Words> = unknown extends AppWording
  ? Wording
  : {
      readonly [Key in keyof Words]: Key extends keyof AppWording
        ? Placeholders<AppWording[Key]> extends Placeholders<Words[Key]>
          ? string
          : `The app's sentence for ${Key & string} asks for a value this screen doesn't have.`
        : `The app has no sentence for ${Key & string}.`;
    };

export type TranslateWords<Words> = <Key extends keyof Words & string>(
  key: Key,
  ...values: [Placeholders<Words[Key]>] extends [never]
    ? []
    : [Readonly<Record<Placeholders<Words[Key]>, string>>]
) => string;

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
