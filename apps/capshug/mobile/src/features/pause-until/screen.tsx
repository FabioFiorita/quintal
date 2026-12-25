import { useIsOffline, usePauseMedicine } from "@capshug/client";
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
  useToday,
} from "../../ui/index.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { changeAlert } from "../medicines/change-alert.ts";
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
  const offline = useIsOffline();
  const pause = usePauseMedicine();
  const [date, setDate] = useState(() => addDays(today, 1));
  const [time, setTime] = useState("08:00");
  const [submitted, setSubmitted] = useState(false);
  const until = atWallClock(date, time);
  const pastDate = date < today;
  const pastTime = until <= now;

  function save() {
    if (pastTime) {
      setSubmitted(true);
      return;
    }
    haptics.tap("tick");
    void pause
      .mutateAsync({ medicineId: medicine.id, until })
      .catch(changeAlert(t, problemMessage));
    router.back();
  }

  return (
    <ActionScreen>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <Text variant="name">{medicine.name}</Text>
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <DateField
            label={t("pause.date")}
            value={date}
            onChange={setDate}
            error={submitted && pastDate ? t("pause.invalidDate") : undefined}
          />
        </View>
        <View className="flex-1">
          <TimeField
            label={t("pause.time")}
            value={time}
            onChange={setTime}
            error={submitted && !pastDate && pastTime ? t("medicines.pauseEndPassed") : undefined}
          />
        </View>
      </View>
      <MainAction label={t("pause.save")} onPress={save} />
    </ActionScreen>
  );
}
