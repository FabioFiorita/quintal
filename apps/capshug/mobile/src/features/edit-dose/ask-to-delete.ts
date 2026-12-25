import { deleteReopens, doseVerb, type Dose, type Medicine } from "@capshug/contracts";
import { useAskFirst, useLanguage, useNow, useToday } from "../../ui/index.ts";
import { localDate } from "../../ui/dates.ts";
import { useOtherPerson } from "../people/people.ts";

export function useAskToDelete(dose: Dose, medicine: Medicine) {
  const { t } = useLanguage();
  const askFirst = useAskFirst();
  const now = useNow();
  const today = useToday();
  const other = useOtherPerson(medicine.personId);
  return (onPress: () => void) => {
    const reopens = deleteReopens(dose, other ? localDate(Date.parse(now), other.timeZone) : today);
    const givesStock = dose.status === "taken" && medicine.stock !== null;
    askFirst(
      t("editDose.deleteConfirm", { name: medicine.name }),
      [
        reopens
          ? t("editDose.deleteReopens", { context: doseVerb(medicine.form) })
          : t("editDose.deleteGone"),
        givesStock ? t("editDose.deleteStock") : null,
        t("history.cannotUndo"),
      ]
        .filter(Boolean)
        .join(" "),
      { label: t("medicines.delete"), danger: true, onPress },
    );
  };
}
