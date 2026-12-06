import {
  useArchiveMedicine,
  useDeleteMedicine,
  usePauseMedicine,
  useResumeMedicine,
} from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { Alert } from "react-native";
import { useLanguage } from "../../ui/index.ts";
import { useWhenSubscribed } from "../paywall/gate.ts";
import { requiresSubscription } from "../paywall/refusal.ts";
import { problemMessage } from "./problems.ts";

export function useMedicineActions() {
  const { t } = useLanguage();
  const router = useRouter();
  const pause = usePauseMedicine();
  const resume = useResumeMedicine();
  const archive = useArchiveMedicine();
  const remove = useDeleteMedicine();
  const whenSubscribed = useWhenSubscribed();
  const failed = (error: unknown) => {
    if (requiresSubscription(error)) return;
    Alert.alert(problemMessage(t, error), undefined, [{ text: t("medicines.close") }]);
  };

  return {
    edit: whenSubscribed((medicine: Medicine) => router.navigate(`/medicines/${medicine.id}/edit`)),
    treatmentLimit: whenSubscribed((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/treatment-limit`),
    ),
    deleting: remove.isPending,
    refill: whenSubscribed((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/refill`),
    ),
    correctStock: whenSubscribed((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/stock`),
    ),
    canPause: (medicine: Medicine) => !medicine.finished,
    pauseLabel: (medicine: Medicine) =>
      medicine.status === "paused" ? t("medicines.resume") : t("medicines.pause"),
    togglePause: whenSubscribed((medicine: Medicine) =>
      medicine.status === "paused"
        ? resume.mutate(medicine.id, { onError: failed })
        : Alert.alert(t("medicines.pauseHow", { name: medicine.name }), undefined, [
            { text: t("medicines.cancel"), style: "cancel" },
            {
              text: t("medicines.pauseUntilResume"),
              onPress: () =>
                pause.mutate({ medicineId: medicine.id, until: null }, { onError: failed }),
            },
            {
              text: t("medicines.pauseUntilDate"),
              onPress: () => router.navigate(`/medicines/${medicine.id}/pause`),
            },
          ]),
    ),
    archive: whenSubscribed((medicine: Medicine, onArchived?: () => void) =>
      archive.mutate(medicine.id, { onSuccess: onArchived, onError: failed }),
    ),
    remove: whenSubscribed((medicine: Medicine, onDeleted?: () => void) =>
      Alert.alert(
        t("medicines.deleteConfirm", { name: medicine.name }),
        t("medicines.deleteDetail"),
        [
          { text: t("medicines.cancel"), style: "cancel" },
          {
            text: t("medicines.delete"),
            style: "destructive",
            onPress: () => remove.mutate(medicine.id, { onSuccess: onDeleted, onError: failed }),
          },
        ],
      ),
    ),
  };
}

export type MedicineActions = ReturnType<typeof useMedicineActions>;
