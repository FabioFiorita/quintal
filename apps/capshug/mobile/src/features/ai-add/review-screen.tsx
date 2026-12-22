import { useIsOffline } from "@capshug/client";
import { ActionScreen, OfflineNote, Text, useLanguage } from "../../ui/index.ts";
import { ForWhom } from "../people/person-choice.tsx";
import { useAddMedicineFlow } from "./flow.tsx";
import { DraftReview } from "./review.tsx";

export function ReviewScreen() {
  const { t } = useLanguage();
  const offline = useIsOffline();
  const { review, setReview } = useAddMedicineFlow();
  if (review === null) return null;
  return (
    <ActionScreen>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <Text variant="quiet">{t("aiAdd.checkPackage")}</Text>
      <ForWhom />
      <DraftReview
        review={review}
        onChange={(changed) =>
          setReview(
            (current) =>
              current && {
                ...current,
                medicines: current.medicines.map((medicine) =>
                  medicine.key === changed.key ? changed : medicine,
                ),
              },
          )
        }
        onRemove={(keys) =>
          setReview(
            (current) =>
              current && {
                ...current,
                medicines: current.medicines.filter(({ key }) => !keys.includes(key)),
              },
          )
        }
      />
    </ActionScreen>
  );
}
