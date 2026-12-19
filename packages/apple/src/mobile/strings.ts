export type Wording = Readonly<Record<string, string>>;

type Languages = Readonly<Record<string, Wording>> & { readonly en: Wording };

export interface StringCatalog {
  readonly sourceLanguage: string;
  readonly strings: Record<
    string,
    {
      readonly extractionState: "manual";
      readonly localizations: Record<
        string,
        { readonly stringUnit: { readonly state: "translated"; readonly value: string } }
      >;
    }
  >;
  readonly version: "1.0";
}

const keysStartingWith = (wording: Wording, ...prefixes: string[]) =>
  Object.keys(wording).filter((key) => prefixes.some((prefix) => key.startsWith(prefix)));

function xcstrings(catalog: StringCatalog) {
  const json = JSON.stringify(catalog, null, 2);
  return `${json.replace(/^(\s*"(?:[^"\\]|\\.)*"): /gm, "$1 : ")}\n`;
}

export function widgetStrings(wording: Languages) {
  return xcstrings(stringCatalog(wording, keysStartingWith(wording.en, "widget.", "siri.")));
}

export function shortcutPhrases(wording: Languages) {
  return xcstrings(phraseCatalog(wording, keysStartingWith(wording.en, "shortcut.")));
}

export function phrasesInSwift(swift: string) {
  return [...swift.matchAll(/^\s+"(.*\\\(\.applicationName\).*)",?$/gm)]
    .map(([, phrase = ""]) =>
      phrase
        .replace(/\\\(\\\.\$(\w+)\)/g, "${$1}")
        .replace("\\(.applicationName)", "${applicationName}"),
    )
    .sort();
}

const placeholder = /\{\{\s*(\w+)\s*\}\}/g;

function placeholdersOf(value: string) {
  return [...value.matchAll(placeholder)].map(([, name]) => name ?? "");
}

function formatOf(value: string, order: readonly string[], where: string) {
  return value.replaceAll("%", "%%").replace(placeholder, (_, name: string) => {
    const position = order.indexOf(name);
    if (position === -1) throw new Error(`${where} uses {{${name}}}, which the source text lacks.`);
    return `%${position + 1}$@`;
  });
}

export function stringCatalog(
  languages: Readonly<Record<string, Wording>>,
  keys: readonly string[],
  sourceLanguage = "en",
): StringCatalog {
  const source = languages[sourceLanguage];
  if (!source) throw new Error(`The wording has no ${sourceLanguage}, the source language.`);
  const strings: Record<string, StringCatalog["strings"][string]> = {};
  for (const key of [...keys].sort()) {
    const sourceValue = source[key];
    if (sourceValue === undefined) throw new Error(`${sourceLanguage} has no ${key}.`);
    const order = placeholdersOf(sourceValue);
    const localizations: Record<string, StringCatalog["strings"][string]["localizations"][string]> =
      {};
    for (const [language, wording] of Object.entries(languages)) {
      const value = wording[key];
      if (value === undefined) throw new Error(`${language} has no ${key}.`);
      localizations[language] = {
        stringUnit: { state: "translated", value: formatOf(value, order, `${language} ${key}`) },
      };
    }
    strings[key] = { extractionState: "manual", localizations };
  }
  return { sourceLanguage, strings, version: "1.0" };
}

function phraseOf(value: string, names: ReadonlySet<string>, where: string) {
  return value.replace(placeholder, (_, name: string) => {
    if (!names.has(name))
      throw new Error(`${where} uses {{${name}}}, which the source text lacks.`);
    return `\${${name}}`;
  });
}

export function phraseCatalog(
  languages: Readonly<Record<string, Wording>>,
  keys: readonly string[],
  sourceLanguage = "en",
): StringCatalog {
  const source = languages[sourceLanguage];
  if (!source) throw new Error(`The wording has no ${sourceLanguage}, the source language.`);
  const strings: Record<string, StringCatalog["strings"][string]> = {};
  for (const key of keys) {
    const sourceValue = source[key];
    if (sourceValue === undefined) throw new Error(`${sourceLanguage} has no ${key}.`);
    const names = new Set(placeholdersOf(sourceValue));
    const localizations: Record<string, StringCatalog["strings"][string]["localizations"][string]> =
      {};
    for (const [language, wording] of Object.entries(languages)) {
      const value = wording[key];
      if (value === undefined) throw new Error(`${language} has no ${key}.`);
      localizations[language] = {
        stringUnit: { state: "translated", value: phraseOf(value, names, `${language} ${key}`) },
      };
    }
    strings[phraseOf(sourceValue, names, `${sourceLanguage} ${key}`)] = {
      extractionState: "manual",
      localizations,
    };
  }
  return {
    sourceLanguage,
    strings: Object.fromEntries(Object.entries(strings).sort(([a], [b]) => a.localeCompare(b))),
    version: "1.0",
  };
}
