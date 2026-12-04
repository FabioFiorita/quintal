import { useIsOffline, usePauseMedicine } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import {
  addDays,
  atWallClock,
  Button,
  DateField,
  FormScreen,
  OfflineNote,
  Text,
  TimeField,
  unreadable,
  useLanguage,
  useToday,
  writeDate,
  writeTime,
  type Typed,
} from "../../ui/index.ts";
import { WithMedicine } from "../medicines/medicine-form.tsx";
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
  const { t, locale } = useLanguage();
  const router = useRouter();
  const today = useToday();
  const offline = useIsOffline();
  const pause = usePauseMedicine();
  const [date, setDate] = useState<Typed<string>>(() => addDays(today, 1));
  const [time, setTime] = useState<Typed<string>>("08:00");
  const [problems, setProblems] = useState<{ date?: string; time?: string; saving?: string }>({});

  function save() {
    const validDate = date !== null && date !== unreadable && date >= today ? date : null;
    const validTime = time !== null && time !== unreadable ? time : null;
    setProblems({
      date:
        validDate === null
          ? t("pause.invalidDate", { example: writeDate(addDays(today, 1), locale) })
          : undefined,
      time:
        validTime === null
          ? t("schedule.invalidTime", { example: writeTime("08:00", locale) })
          : undefined,
    });
    if (validDate === null || validTime === null) return;
    pause.mutate(
      { medicineId: medicine.id, until: atWallClock(validDate, validTime) },
      {
        onSuccess: () => router.back(),
        onError: (error) => setProblems({ saving: problemMessage(t, error) }),
      },
    );
  }

  return (
    <FormScreen>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <Text variant="heading">{medicine.name}</Text>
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
          <TimeField
            label={t("pause.time")}
            value={time}
            onChange={setTime}
            error={problems.time}
          />
        </View>
      </View>
      {problems.saving ? <Text variant="error">{problems.saving}</Text> : null}
      <Button label={t("pause.save")} disabled={pause.isPending} onPress={save} />
    </FormScreen>
  );
}
