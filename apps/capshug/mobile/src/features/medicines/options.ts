import type { Medicine } from "@capshug/contracts";
import type { MenuOption, useLanguage } from "../../ui/index.ts";
import type { MedicineActions } from "./actions.ts";

type Translate = ReturnType<typeof useLanguage>["t"];

export function medicineOptions(
  t: Translate,
  medicine: Medicine,
  actions: MedicineActions,
  { offersRefill = false, onGone }: { offersRefill?: boolean; onGone?: () => void } = {},
): readonly MenuOption[] {
  return [
    { label: t("medicines.edit"), onPress: () => actions.edit(medicine) },
    ...(offersRefill
      ? [{ label: t("medicines.refill"), onPress: () => actions.refill(medicine) }]
      : []),
    { label: t("medicines.correctStock"), onPress: () => actions.correctStock(medicine) },
    { label: t("medicines.treatmentLimit"), onPress: () => actions.treatmentLimit(medicine) },
    ...(actions.canPause(medicine)
      ? [{ label: actions.pauseLabel(medicine), onPress: () => actions.togglePause(medicine) }]
      : []),
    { label: t("medicines.archive"), onPress: () => actions.archive(medicine, onGone) },
    {
      label: t("medicines.delete"),
      danger: true,
      onPress: () => actions.remove(medicine, onGone),
    },
  ];
}
