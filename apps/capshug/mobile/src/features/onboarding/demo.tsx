import { doseVerb } from "@capshug/contracts";
import { useState } from "react";
import { View } from "react-native";
import { Bubbles, Button, Text, useClock, useLanguage } from "../../ui/index.ts";

const packSize = 10;
const demoTime = "08:00";

export function DemoPack() {
  const { t } = useLanguage();
  const clock = useClock();
  const [taken, setTaken] = useState(false);
  const left = taken ? packSize - 1 : packSize;
  return (
    <View className="gap-3">
      {taken ? null : (
        <View className="rounded-2xl border border-border bg-card px-4 py-3">
          <Text variant="label">{t("onboarding.demoReminder")}</Text>
        </View>
      )}
      <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
        <View className="gap-0.5">
          <Text variant="name">{t("onboarding.demoMedicine")}</Text>
          <Text variant="quiet">
            {taken
              ? t("today.takenAt", { time: clock.writeTime(demoTime), context: doseVerb() })
              : t("today.dueAt", { time: clock.writeTime(demoTime) })}
          </Text>
        </View>
        <Bubbles
          full={left}
          popped={packSize - left}
          color="violet"
          label={t("onboarding.demoPack", { left })}
        />
        {taken ? null : <Button label={t("onboarding.demoTake")} onPress={() => setTaken(true)} />}
      </View>
    </View>
  );
}
