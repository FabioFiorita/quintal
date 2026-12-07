import { wording, type TranslationKey } from "@capshug/i18n";
import { stringCatalog } from "@quintal/apple";

const widgetKeys = Object.keys(wording.en).filter((key): key is TranslationKey =>
  key.startsWith("widget."),
);

export function widgetStrings() {
  const json = JSON.stringify(stringCatalog(wording, widgetKeys), null, 2);
  return `${json.replace(/^(\s*"(?:[^"\\]|\\.)*"): /gm, "$1 : ")}\n`;
}
