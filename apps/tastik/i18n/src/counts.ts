import type { Locale } from "@quintal/i18n/locales";
import { numbers } from "./numbers.ts";
import type { Translate, TranslationKey } from "./index.ts";

const sentences = {
  items: ["capture.one", "capture.many"],
  toOrganize: ["organize.one", "organize.many"],
  apply: ["organize.applyOne", "organize.applyMany"],
  organized: ["organize.doneOne", "organize.doneMany"],
  left: ["organize.leftOne", "organize.leftMany"],
  notUndone: ["organize.notUndoneOne", "organize.notUndoneMany"],
  unread: ["organize.unreadOne", "organize.unreadMany"],
} as const satisfies Record<string, readonly [TranslationKey, TranslationKey]>;

export function counts(t: Translate, locale: Locale) {
  return (said: keyof typeof sentences, count: number) => {
    const [one, many] = sentences[said];
    return count === 1 ? t(one) : t(many, { number: numbers(locale)(count) });
  };
}
