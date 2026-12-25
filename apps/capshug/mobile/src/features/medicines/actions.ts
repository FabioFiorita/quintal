import {
  useArchiveMedicine,
  useDeleteMedicine,
  usePauseMedicine,
  useResumeMedicine,
} from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useAskFirst } from "../../ui/index.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { changeAlert } from "./change-alert.ts";
import { problemMessage } from "./problems.ts";

export function useMedicineActions() {
  const { t } = useLanguage();
  const askFirst = useAskFirst();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const pause = usePauseMedicine();
  const resume = useResumeMedicine();
  const archive = useArchiveMedicine();
  const remove = useDeleteMedicine();
  const access = useTrackingAccess();
  const failed = changeAlert(t, problemMessage);

  return {
    edit: access.track((medicine: Medicine) => router.navigate(`/medicines/${medicine.id}/edit`)),
    treatmentLimit: access.track((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/treatment-limit`),
    ),
    refill: access.paid((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/refill`),
    ),
    correctStock: access.paid((medicine: Medicine) =>
      router.navigate(`/medicines/${medicine.id}/stock`),
    ),
    canPause: (medicine: Medicine) => !medicine.finished,
    pauseLabel: (medicine: Medicine) =>
      medicine.status === "paused" ? t("medicines.resume") : t("medicines.pause"),
    togglePause: access.track((medicine: Medicine) => {
      if (medicine.status === "paused") {
        haptics.tap("tick");
        resume.mutate(medicine.id, { onError: failed });
        return;
      }
      askFirst(
        t("medicines.pauseHow", { name: medicine.name }),
        undefined,
        {
          label: t("medicines.pauseUntilResume"),
          onPress: () => {
            haptics.tap("tick");
            pause.mutate({ medicineId: medicine.id, until: null }, { onError: failed });
          },
        },
        {
          label: t("medicines.pauseUntilDate"),
          onPress: () => router.navigate(`/medicines/${medicine.id}/pause`),
        },
      );
    }),
    archive: access.archive((medicine: Medicine, onArchived?: () => void) => {
      haptics.tap("tick");
      void archive.mutateAsync(medicine.id).catch(failed);
      onArchived?.();
    }),
    remove: access.track((medicine: Medicine, onDeleted?: () => void) =>
      askFirst(t("medicines.deleteConfirm", { name: medicine.name }), t("medicines.deleteDetail"), {
        label: t("medicines.delete"),
        danger: true,
        onPress: () =>
          remove.mutate(medicine.id, {
            onSuccess: () => {
              haptics.tap("tick");
              onDeleted?.();
            },
            onError: failed,
          }),
      }),
    ),
  };
}

export type MedicineActions = ReturnType<typeof useMedicineActions>;
