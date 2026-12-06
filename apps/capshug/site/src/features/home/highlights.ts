import type { TranslationKey } from "@capshug/i18n";

export const highlights = [
  { title: "features.reminders.title", text: "features.reminders.1" },
  { title: "features.schedules.title", text: "features.schedules.1" },
  { title: "features.stock.title", text: "features.stock.1" },
  { title: "features.add.title", text: "features.add.1" },
  { title: "features.history.title", text: "features.history.1" },
  { title: "features.anvisa.title", text: "features.anvisa.1" },
] as const satisfies readonly { title: TranslationKey; text: TranslationKey }[];
