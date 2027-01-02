import { usePauseMedicine } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { addDays } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  MainAction,
  atWallClock,
  DateField,
  ActionScreen,
  OfflineNote,
  Text,
  TimeField,
  useLanguage,
  useNow,
  useSaveForm,
  useToday,
} from "../../ui/index.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { problemMessage } from "../medicines/problems.ts";

export function PauseUntilScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  return (
    <WithMedicine medicineId={medicineId} title={t("pause.title")}>
      {(medicine) => <PauseUntilForm medicine={medicine} />}
    </WithMedicine>
  );
}

function PauseUntilForm({ medicine }: { medicine: Medicine }) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const today = useToday();
  const now = useNow();
  const pause = usePauseMedicine();
  const [date, setDate] = useState(() => addDays(today, 1));
  const [time, setTime] = useState("08:00");
  const form = useSaveForm({ problemText: (error) => problemMessage(t, error) });
  const until = atWallClock(date, time);
  const pastDate = date < today;
  const pastTime = until <= now;

  function save() {
    if (pastTime) return form.invalid();
    form.save(pause, { medicineId: medicine.id, until }, () => {
      haptics.tap("tick");
      router.back();
    });
  }

  return (
    <ActionScreen failedSaves={form.failedSaves}>
      <OfflineNote>{t("medicineForm.offline")}</OfflineNote>
      <Text variant="name">{medicine.name}</Text>
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <DateField
            label={t("pause.date")}
            value={date}
            onChange={setDate}
            error={form.failedSaves > 0 && pastDate ? t("pause.invalidDate") : undefined}
          />
        </View>
        <View className="flex-1">
          <TimeField
            label={t("pause.time")}
            value={time}
            onChange={setTime}
            error={
              form.failedSaves > 0 && !pastDate && pastTime
                ? t("medicines.pauseEndPassed")
                : undefined
            }
          />
        </View>
      </View>
      <MainAction
        label={t("pause.save")}
        loading={pause.isPending}
        problem={form.problem}
        onPress={save}
      />
    </ActionScreen>
  );
}
