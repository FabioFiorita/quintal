import {
  useArchiveMedicine,
  useDeleteMedicine,
  usePauseMedicine,
  useResumeMedicine,
} from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { Alert } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { useWhenSubscribed } from "../paywall/gate.ts";
import { changeAlert } from "./change-alert.ts";
import { problemMessage } from "./problems.ts";

export function useMedicineActions() {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const pause = usePauseMedicine();
  const resume = useResumeMedicine();
  const archive = useArchiveMedicine();
  const remove = useDeleteMedicine();
  const whenSubscribed = useWhenSubscribed();
  const failed = changeAlert(t, problemMessage);

  return {
    edit: whenSubscribed((medicine: Medicine) => router.navigate(`/medicines/${medicine.id}/edit`)),
    treatmentLimit: whenSubscribed((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/treatment-limit`),
    ),
    refill: whenSubscribed((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/refill`),
    ),
    correctStock: whenSubscribed((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/stock`),
    ),
    canPause: (medicine: Medicine) => !medicine.finished,
    pauseLabel: (medicine: Medicine) =>
      medicine.status === "paused" ? t("medicines.resume") : t("medicines.pause"),
    togglePause: whenSubscribed((medicine: Medicine) => {
      if (medicine.status === "paused") {
        haptics.tap("tick");
        resume.mutate(medicine.id, { onError: failed });
        return;
      }
      Alert.alert(t("medicines.pauseHow", { name: medicine.name }), undefined, [
        { text: t("medicines.cancel"), style: "cancel" },
        {
          text: t("medicines.pauseUntilResume"),
          onPress: () => {
            haptics.tap("tick");
            pause.mutate({ medicineId: medicine.id, until: null }, { onError: failed });
          },
        },
        {
          text: t("medicines.pauseUntilDate"),
          onPress: () => router.navigate(`/medicines/${medicine.id}/pause`),
        },
      ]);
    }),
    archive: whenSubscribed((medicine: Medicine, onArchived?: () => void) => {
      haptics.tap("tick");
      void archive.mutateAsync(medicine.id).catch(failed);
      onArchived?.();
    }),
    remove: whenSubscribed((medicine: Medicine, onDeleted?: () => void) =>
      Alert.alert(
        t("medicines.deleteConfirm", { name: medicine.name }),
        t("medicines.deleteDetail"),
        [
          { text: t("medicines.cancel"), style: "cancel" },
          {
            text: t("medicines.delete"),
            style: "destructive",
            onPress: () =>
              remove.mutate(medicine.id, {
                onSuccess: () => {
                  haptics.tap("tick");
                  onDeleted?.();
                },
                onError: failed,
              }),
          },
        ],
      ),
    ),
  };
}

export type MedicineActions = ReturnType<typeof useMedicineActions>;
