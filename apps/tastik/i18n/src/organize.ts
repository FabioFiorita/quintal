import type { Locale } from "@quintal/i18n/locales";
import { numbers } from "./numbers.ts";
import type { Translate, TranslationKey } from "./index.ts";

const counts = {
  toOrganize: ["organize.one", "organize.many"],
  apply: ["organize.applyOne", "organize.applyMany"],
  organized: ["organize.doneOne", "organize.doneMany"],
  left: ["organize.leftOne", "organize.leftMany"],
  notUndone: ["organize.notUndoneOne", "organize.notUndoneMany"],
  unread: ["organize.unreadOne", "organize.unreadMany"],
} as const satisfies Record<string, readonly [TranslationKey, TranslationKey]>;

export function organizeCounts(t: Translate, locale: Locale) {
  return (said: keyof typeof counts, count: number) => {
    const [one, many] = counts[said];
    return count === 1 ? t(one) : t(many, { number: numbers(locale)(count) });
  };
}
