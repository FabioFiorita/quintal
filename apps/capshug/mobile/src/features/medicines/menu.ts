import type { Medicine } from "@capshug/contracts";
import { ActionSheetIOS } from "react-native";
import type { useLanguage } from "../../ui/index.ts";
import type { MedicineActions } from "./actions.ts";

type Translate = ReturnType<typeof useLanguage>["t"];

export interface MedicineOption {
  readonly label: string;
  readonly danger?: boolean;
  readonly onPress: () => void;
}

export function medicineOptions(
  t: Translate,
  medicine: Medicine,
  actions: MedicineActions,
  { offersRefill = false, onGone }: { offersRefill?: boolean; onGone?: () => void } = {},
): readonly MedicineOption[] {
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

export function showSystemMenu({
  title,
  options,
  cancelLabel,
  anchor,
}: {
  title: string;
  options: readonly MedicineOption[];
  cancelLabel: string;
  anchor?: number;
}) {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...options.map(({ label }) => label), cancelLabel],
      destructiveButtonIndex: options.flatMap(({ danger }, index) => (danger ? [index] : [])),
      cancelButtonIndex: options.length,
      ...(anchor === undefined ? {} : { anchor }),
    },
    (chosen) => options[chosen]?.onPress(),
  );
}
