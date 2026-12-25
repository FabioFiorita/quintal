import { type CreateMedicine, type DoseUnit, type MedicineForm } from "@capshug/contracts";
import { listText, repeatText, scheduleText, amountWords } from "@capshug/i18n/medicine-words";
import type { Locale, Translate } from "@capshug/i18n";
import { writeDay } from "../../ui/dates.ts";
import { readNumber } from "../../ui/numbers.ts";
import type { NewMedicineDraft } from "../medicine-form/draft.ts";
import { shownStock } from "../medicines/amounts.ts";
import { countedIn } from "../medicines/wording.ts";
import type { ChatMedicine, Question } from "./chat.ts";

export interface Fact {
  readonly label: string;
  readonly value: string;
  readonly short?: string;
}

type WriteTime = (time: string) => string;

const feminineForms: readonly MedicineForm[] = ["capsule", "injection", "cream", "powder"];
const feminineUnits: readonly DoseUnit[] = ["drop", "spray", "iu"];

function stockQuestion(t: Translate, locale: Locale, { form, unit, schedules }: NewMedicineDraft) {
  const feminine = unit === "count" ? feminineForms.includes(form) : feminineUnits.includes(unit);
  const question = t("medicineChat.askStock", {
    unit: countedIn(t, locale, { form, unit }),
    context: feminine ? "feminine" : undefined,
  });
  return schedules.every(({ kind }) => kind === "as_needed")
    ? question
    : t("medicineChat.askStockWarned", { question });
}

function plainQuestion(
  t: Translate,
  locale: Locale,
  about: Question["about"],
  { draft }: ChatMedicine,
) {
  switch (about) {
    case "name":
      return t("medicineChat.askName");
    case "weekdays":
      return t("medicineChat.askWeekdays");
    case "times":
      return draft.schedules[0]?.kind === "times"
        ? t("medicineChat.askTimes")
        : t("medicineChat.askFirstTime");
    case "amount":
      return draft.unit === "count"
        ? t("medicineChat.askAmount")
        : t("medicineChat.askAmountIn", {
            unit: countedIn(t, locale, draft),
          });
    case "stock":
      return stockQuestion(t, locale, draft);
  }
}

function fullName({ name, strength }: Pick<NewMedicineDraft, "name" | "strength">) {
  return [name.trim(), strength.trim()].filter(Boolean).join(" ");
}

export function questionText(
  t: Translate,
  locale: Locale,
  about: Question["about"],
  medicine: ChatMedicine,
  named: boolean,
) {
  const question = plainQuestion(t, locale, about, medicine);
  const name = fullName(medicine.draft);
  return named && about !== "name" && name !== ""
    ? t("medicineChat.about", { name, question })
    : question;
}

function scheduleFacts(
  t: Translate,
  locale: Locale,
  writeTime: WriteTime,
  medicine: CreateMedicine & { unit: DoseUnit },
): Fact[] {
  const [schedule] = medicine.schedules;
  const when = t("medicineChat.times");
  const same =
    schedule?.kind === "times" &&
    schedule.times.every(({ amount }) => amount === schedule.times[0]?.amount);
  if (medicine.schedules.length !== 1 || !same || schedule.label) {
    const value = medicine.schedules
      .map((one) => scheduleText(t, locale, writeTime, one, medicine))
      .join("\n");
    return [{ label: when, value }];
  }
  const repeats = repeatText(t, locale, schedule);
  const times = listText(
    t,
    schedule.times.map(({ time }) => writeTime(time)),
  );
  const daily = schedule.unit === "day" && schedule.every === 1 && schedule.cycle === null;
  return [
    {
      label: t("schedule.dose"),
      value: amountWords(t, locale, schedule.times[0]?.amount ?? 1, medicine),
    },
    {
      label: when,
      value: `${repeats.replace(/,$/, "")}\n${times}`,
      short: daily ? times : t("reportPdf.atTimes", { schedule: repeats, times }),
    },
  ];
}

function startFacts(t: Translate, locale: Locale, { schedules }: CreateMedicine): Fact[] {
  const [counted] = schedules.filter(
    (schedule) =>
      schedule.kind === "times" &&
      !schedule.weekdays &&
      (schedule.unit !== "day" || schedule.every > 1 || schedule.cycle),
  );
  return counted === undefined
    ? []
    : [{ label: t("schedule.startsOn"), value: writeDay(counted.startsOn, locale) }];
}

export function factsOf(
  t: Translate,
  locale: Locale,
  writeTime: WriteTime,
  draft: NewMedicineDraft,
  input: CreateMedicine,
): Fact[] {
  const { form, unit } = draft;
  const shape = { form, unit };
  const box = readNumber(draft.boxSize, locale);
  const { stock, strength, notes } = input;
  const { lastDay } = draft.courseEnd;
  return [
    ...(strength ? [{ label: t("medicineChat.strength"), value: strength }] : []),
    ...scheduleFacts(t, locale, writeTime, { ...input, unit }),
    ...startFacts(t, locale, input),
    ...(lastDay === null
      ? []
      : [{ label: t("medicineChat.lastDay"), value: writeDay(lastDay, locale) }]),
    ...(stock == null
      ? []
      : [
          {
            label: t("medicineChat.stock"),
            value: amountWords(t, locale, shownStock(stock), shape),
          },
        ]),
    ...(box === null
      ? []
      : [
          {
            label: t("medicineChat.box"),
            value: amountWords(t, locale, shownStock(box), shape),
          },
        ]),
    ...(notes ? [{ label: t("medicineChat.notes"), value: notes }] : []),
  ];
}

export function shortFacts(t: Translate, facts: readonly Fact[]) {
  const lead: readonly string[] = [t("medicineChat.strength"), t("schedule.dose")];
  const first = facts.filter(({ label }) => lead.includes(label)).map(({ value }) => value);
  const rest = facts
    .filter(({ label }) => !lead.includes(label))
    .map(({ label, value, short }) =>
      label === t("medicineChat.times") ? (short ?? value) : `${label}: ${value}`,
    );
  return [first.join(", "), ...rest].filter(Boolean);
}
