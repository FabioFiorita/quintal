import type { MedicineForm } from "./values.pure.ts";

export const doseVerbs = ["take", "use", "apply", "inject"] as const;
export type DoseVerb = (typeof doseVerbs)[number];

const verbForForm: Readonly<Partial<Record<MedicineForm, DoseVerb>>> = {
  cream: "use",
  spray: "use",
  drops: "use",
  inhaler: "use",
  suppository: "use",
  patch: "apply",
  injection: "inject",
};

export function doseVerb(...forms: readonly MedicineForm[]): DoseVerb {
  const verbs = new Set(forms.map((form) => verbForForm[form] ?? "take"));
  const [only] = verbs;
  return verbs.size === 1 && only !== undefined ? only : "take";
}
