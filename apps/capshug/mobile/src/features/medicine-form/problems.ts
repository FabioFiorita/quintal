import { limits } from "@capshug/contracts";
import { formatAmount } from "@capshug/i18n/medicine-words";
import type { Locale, Translate } from "@capshug/i18n";
import { scheduleProblem } from "../medicines/problems.ts";
import type { FieldProblem, Problems } from "./draft.ts";

export function invalidDose(t: Translate, locale: Locale) {
  return t("schedule.invalidDose", { max: formatAmount(limits.amount, locale) });
}

function fieldMessage(t: Translate, locale: Locale, problem: FieldProblem): string {
  switch (problem.kind) {
    case "missingName":
      return t("medicineForm.invalidName");
    case "tooLong":
      return t("medicineForm.tooLong", { max: problem.max });
    case "stock":
      return t("medicineForm.invalidStock");
    case "boxSize":
      return t("medicineForm.invalidBox");
    case "dose":
      return invalidDose(t, locale);
    case "missingTime":
      return t("schedule.missingTime", { context: problem.verb });
    case "whole":
      return t("schedule.invalidWhole", { max: problem.max });
    case "lastDay":
      return t("courseEnd.invalidDate");
    case "stopAt":
      return t("courseEnd.invalidStock");
    case "schedule":
      return scheduleProblem(t, problem.code);
  }
}

export function problemText(t: Translate, locale: Locale, problems: Problems) {
  return (field: string) => {
    const problem = problems[field];
    return problem ? fieldMessage(t, locale, problem) : undefined;
  };
}
