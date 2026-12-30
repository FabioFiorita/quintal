import type { TranslationKey } from "@porcelain/i18n";

const words = {
  null: "settings.after.never",
  0: "settings.after.atOnce",
  7: "settings.after.week",
  30: "settings.after.month",
  90: "settings.after.threeMonths",
} as const satisfies Record<string, TranslationKey>;

export type DaysChoice = 0 | 7 | 30 | 90 | null;

export const archiveChoices: readonly DaysChoice[] = [null, 0, 7, 30];
export const deleteChoices: readonly DaysChoice[] = [null, 7, 30, 90];

export const daysWords = (choice: DaysChoice) => words[`${choice}`];

export const daysOf = (choice: string) => (choice === "null" ? null : Number(choice));
