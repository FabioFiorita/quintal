import { useIsOffline, usePauseMedicine } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  MainAction,
  addDays,
  atWallClock,
  DateField,
  ActionScreen,
  OfflineNote,
  Text,
  TimeField,
  useLanguage,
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
  const router = useRouter();
  const today = useToday();
  const offline = useIsOffline();
  const pause = usePauseMedicine();
  const [date, setDate] = useState(() => addDays(today, 1));
  const [time, setTime] = useState("08:00");
  const [problems, setProblems] = useState<{ date?: string; saving?: string }>({});

  function save() {
    const pastDate = date < today;
    setProblems({ date: pastDate ? t("pause.invalidDate") : undefined });
    if (pastDate) return;
    pause.mutate(
      { medicineId: medicine.id, until: atWallClock(date, time) },
      {
        onSuccess: () => router.back(),
        onError: (error) => setProblems({ saving: problemMessage(t, error) }),
      },
    );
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
            error={problems.date}
          />
        </View>
        <View className="flex-1">
          <TimeField label={t("pause.time")} value={time} onChange={setTime} />
        </View>
      </View>
      {problems.saving ? <Text variant="error">{problems.saving}</Text> : null}
      <MainAction label={t("pause.save")} disabled={pause.isPending} onPress={save} />
    </ActionScreen>
  );
}
