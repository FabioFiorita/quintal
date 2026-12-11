import { wording, type TranslationKey } from "@capshug/i18n";
import { phraseCatalog, stringCatalog, type StringCatalog } from "@quintal/apple";

const keysStartingWith = (...prefixes: string[]) =>
  Object.keys(wording.en).filter((key): key is TranslationKey =>
    prefixes.some((prefix) => key.startsWith(prefix)),
  );

function xcstrings(catalog: StringCatalog) {
  const json = JSON.stringify(catalog, null, 2);
  return `${json.replace(/^(\s*"(?:[^"\\]|\\.)*"): /gm, "$1 : ")}\n`;
}

export function widgetStrings() {
  return xcstrings(stringCatalog(wording, keysStartingWith("widget.", "siri.")));
}

export function shortcutPhrases() {
  return xcstrings(phraseCatalog(wording, keysStartingWith("shortcut.")));
}
