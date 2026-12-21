import type { DoseUnit, MedicineForm, MedicineRecord } from "./domain.ts";

export type CountedForm = "capsule" | "pill" | "injection" | "patch" | "suppository";
export type NamedUnit = "puff" | "drop" | "spray" | "iu";
export type AmountLanguage = "en" | "pt-BR";

export type AmountWording =
  | `reportPdf.${CountedForm | "unit"}`
  | `reportPdf.${CountedForm | "unit"}One`
  | `unit.${Exclude<DoseUnit, "count">}`
  | `unit.${NamedUnit}One`;

const singularBelow: Record<AmountLanguage, (amount: number) => boolean> = {
  en: (amount) => amount === 1,
  "pt-BR": (amount) => amount < 2,
};

const countedForms: readonly MedicineForm[] = [
  "capsule",
  "pill",
  "injection",
  "patch",
  "suppository",
] satisfies CountedForm[];

function isCounted(form: MedicineForm): form is CountedForm {
  return countedForms.includes(form);
}

export type StockUnit = Exclude<DoseUnit, "count"> | CountedForm | "unit";

export function stockUnitOf({ form, unit }: Pick<MedicineRecord, "form" | "unit">): StockUnit {
  if (unit !== "count") return unit;
  return isCounted(form) ? form : "unit";
}

function isNamed(unit: DoseUnit): unit is NamedUnit {
  return unit === "puff" || unit === "drop" || unit === "spray" || unit === "iu";
}

type Word = (key: AmountWording) => string;

function measuredWord(
  t: Word,
  unit: Exclude<DoseUnit, "count">,
  named: NamedUnit | null,
  one: boolean,
) {
  return one && named !== null ? namedOne(t, named) : t(`unit.${unit}`);
}

function namedOne(t: Word, unit: NamedUnit) {
  return t(`unit.${unit}One`);
}

function countedWord(t: Word, noun: CountedForm | "unit", one: boolean) {
  return one ? t(`reportPdf.${noun}One`) : t(`reportPdf.${noun}`);
}

export function amountWords(
  t: Word,
  language: AmountLanguage,
  amount: number,
  medicine: Pick<MedicineRecord, "form" | "unit">,
) {
  const { form, unit } = medicine;
  const one = singularBelow[language](amount);
  const value = new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(amount);
  if (unit !== "count")
    return `${value} ${measuredWord(t, unit, isNamed(unit) ? unit : null, one)}`;
  return `${value} ${countedWord(t, isCounted(form) ? form : "unit", one)}`;
}
