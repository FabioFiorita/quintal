import type { Medicine } from "@capshug/contracts";
import { Sheet, SheetOption, useLanguage } from "../../ui/index.ts";
import type { MedicineActions } from "./actions.ts";

export function ActionsSheet({
  medicine,
  actions,
  onClose,
  onGone,
}: {
  medicine: Medicine;
  actions: MedicineActions;
  onClose: () => void;
  onGone?: () => void;
}) {
  const { t } = useLanguage();
  const act = (action: (medicine: Medicine, onGone?: () => void) => void) => () => {
    onClose();
    action(medicine, onGone);
  };
  return (
    <Sheet
      open
      title={medicine.name}
      titleVariant="name"
      closeLabel={t("medicines.close")}
      onClose={onClose}
    >
      <SheetOption label={t("medicines.edit")} onPress={act(actions.edit)} />
      <SheetOption label={t("medicines.refill")} onPress={act(actions.refill)} />
      <SheetOption label={t("medicines.correctStock")} onPress={act(actions.correctStock)} />
      <SheetOption label={t("medicines.treatmentLimit")} onPress={act(actions.treatmentLimit)} />
      {actions.canPause(medicine) ? (
        <SheetOption label={actions.pauseLabel(medicine)} onPress={act(actions.togglePause)} />
      ) : null}
      <SheetOption label={t("medicines.archive")} onPress={act(actions.archive)} />
      <SheetOption label={t("medicines.delete")} danger onPress={act(actions.remove)} />
    </Sheet>
  );
}
