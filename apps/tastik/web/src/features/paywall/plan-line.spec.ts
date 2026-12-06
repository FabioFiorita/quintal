import { translator } from "@tastik/i18n";
import { expect, test } from "vitest";
import type { Plan } from "../../integrations/purchases/plans.ts";
import { planLine } from "./plan-line.ts";

const plan = (period: Plan["period"], freeTrial = false): Plan => ({
  id: period,
  period,
  price: "$1",
  freeTrial,
});

test.each([
  ["en", plan("yearly", true), "$1 a year, first week free"],
  ["en", plan("yearly"), "$1 a year"],
  ["en", plan("monthly"), "$1 a month"],
  ["en", plan("weekly"), "$1 a week"],
  ["pt-BR", plan("yearly", true), "$1 por ano, primeira semana grátis"],
  ["pt-BR", plan("monthly"), "$1 por mês"],
  ["pt-BR", plan("weekly"), "$1 por semana"],
] as const)("in %s, words a %o plan as %s", (locale, shown, line) => {
  expect(translator(locale)(planLine(shown), { price: shown.price })).toBe(line);
});
