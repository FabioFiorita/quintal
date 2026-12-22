import { doseVerb, type Medicine, type Today } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Button, CapsuleHeart, EmptyState, useClock, useLanguage } from "../../ui/index.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { nextScheduledDose } from "./plan.ts";
import { nextDoseText } from "./wording.ts";

export function NothingToday({
  medicines,
  day,
  now,
}: {
  medicines: readonly Medicine[];
  day: Today;
  now: string;
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const access = useTrackingAccess();
  const router = useRouter();
  const nextDoseAt = nextScheduledDose(medicines, now);
  const nextDose =
    nextDoseAt === null
      ? undefined
      : nextDoseText(t, locale, clock, day.date, nextDoseAt, day.timeZone ?? undefined);
  const hasMedicines = medicines.some(({ status }) => status !== "archived");
  return hasMedicines ? (
    <EmptyState
      title={t("today.nothingToday", {
        context: doseVerb(...medicines.map(({ form }) => form)),
      })}
      hint={nextDose}
    />
  ) : (
    <EmptyState
      title={t("medicines.empty")}
      hint={t("medicines.emptyHint")}
      picture={<CapsuleHeart width={96} delay={200} />}
    >
      <View className="mt-2 self-stretch">
        <Button
          label={t("medicines.add")}
          onPress={access.add(() => router.navigate("/medicines/add"))}
        />
      </View>
    </EmptyState>
  );
}
