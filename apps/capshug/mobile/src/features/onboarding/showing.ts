import type { CreateMedicine } from "@capshug/contracts";
import { scheduleText, amountWords } from "@capshug/i18n/medicine-words";
import { wallTimeIn } from "../../ui/dates.ts";
import { useClock, useLanguage, useNow } from "../../ui/index.ts";
import { readNumber } from "../../ui/numbers.ts";
import { packOf, type Pack } from "../medicines/pack.ts";
import { leftText } from "../medicines/wording.ts";
import type { Repetition } from "../medicine-form/draft.ts";
import { useFirstRun } from "./first-run.tsx";

export interface Showing {
  readonly name: string;
  readonly repetition: Repetition;
  readonly times: readonly string[];
  readonly next: string | null;
  readonly detail: string;
  readonly summary: string | null;
  readonly stock: number | null;
  readonly left: string | null;
  readonly leftAfterDose: string | null;
  readonly pack: (taken: boolean) => Pack;
  readonly writeTime: (time: string) => string;
}

function doseTimes(medicine: CreateMedicine | null) {
  const schedule = medicine?.schedules[0];
  if (!schedule) return [];
  switch (schedule.kind) {
    case "times":
      return schedule.times.map(({ time }) => time).sort();
    case "interval":
    case "after_last":
      return [schedule.first.time];
    case "as_needed":
      return [];
  }
}

function firstAmount(medicine: CreateMedicine | null) {
  const schedule = medicine?.schedules[0];
  if (!schedule) return 1;
  if (schedule.kind === "times") return schedule.times[0]?.amount ?? 1;
  return schedule.kind === "as_needed" ? 1 : schedule.first.amount;
}

export function useShowing(): Showing {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const now = wallTimeIn(useNow());
  const { draft, repetition, medicine } = useFirstRun();
  const times = doseTimes(medicine);
  const amount = firstAmount(medicine);
  const shape = { form: draft.form, unit: draft.unit };
  const stock = draft.stock.trim() === "" ? null : readNumber(draft.stock, locale);
  const schedule = medicine?.schedules[0];
  return {
    name: draft.name.trim(),
    repetition,
    times,
    next: times.find((time) => time >= now) ?? times[0] ?? null,
    detail:
      repetition === "when_needed"
        ? t("onboarding.whenNeeded")
        : amountWords(t, locale, amount, shape),
    summary: schedule ? scheduleText(t, locale, clock.writeTime, schedule, shape) : null,
    stock,
    left: stock === null ? null : leftText(t, locale, stock, shape),
    leftAfterDose: stock === null ? null : leftText(t, locale, stock - amount, shape),
    pack: (taken) =>
      packOf({
        stock: stock === null ? null : Math.max(stock - (taken ? amount : 0), 0),
        boxSize: stock,
        unit: draft.unit,
      }),
    writeTime: clock.writeTime,
  };
}
