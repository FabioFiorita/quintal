import { limits } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { writeDate, writeTime } from "../../ui/dates.ts";
import { formatAmount } from "../medicines/amounts.ts";
import { scheduleProblem } from "../medicines/problems.ts";
import type { FieldProblem, Problems } from "./draft.ts";

export function fieldMessage(
  t: Translate,
  locale: Locale,
  today: string,
  problem: FieldProblem,
): string {
  switch (problem.kind) {
    case "missingName":
      return t("medicineForm.invalidName");
    case "tooLong":
      return t("medicineForm.tooLong", { max: problem.max });
    case "stock":
      return t("medicineForm.invalidStock");
    case "dose":
      return t("schedule.invalidDose", { max: formatAmount(limits.amount, locale) });
    case "time":
      return t("schedule.invalidTime", { example: writeTime("08:00", locale) });
    case "date":
      return t("schedule.invalidDate", { example: writeDate(today, locale) });
    case "whole":
      return t("schedule.invalidWhole", { max: problem.max });
    case "lastDay":
      return t("courseEnd.invalidDate", { example: writeDate(today, locale) });
    case "stopAt":
      return t("courseEnd.invalidStock");
    case "needsStock":
      return t("medicines.needsStock");
    case "schedule":
      return scheduleProblem(t, problem.code);
  }
}

export function problemText(t: Translate, locale: Locale, today: string, problems: Problems) {
  return (field: string) => {
    const problem = problems[field];
    return problem ? fieldMessage(t, locale, today, problem) : undefined;
  };
}
