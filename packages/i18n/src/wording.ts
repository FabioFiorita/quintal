import type { Locale } from "./locales.ts";

type Words = Readonly<Record<string, string>>;
type Wording = Readonly<Record<Locale, Words>>;
type AllOf<Parts> = (Parts extends unknown ? (part: Parts) => void : never) extends (
  all: infer All,
) => void
  ? All
  : never;

export function joinWording<const Parts extends readonly Wording[]>(...parts: Parts) {
  const join = (locale: Locale): Words =>
    Object.assign({}, ...parts.map((part) => part[locale])) as Words;
  return { en: join("en"), "pt-BR": join("pt-BR") } as {
    readonly [Language in Locale]: AllOf<Parts[number][Language]>;
  };
}
