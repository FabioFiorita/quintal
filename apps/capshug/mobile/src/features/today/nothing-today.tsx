import { doseVerb, type Medicine, type Today } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Button, CapsuleHeart, EmptyState, useClock, useLanguage } from "../../ui/index.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import type { ShownPerson } from "../people/people.ts";
import { nextScheduledDose } from "./plan.ts";
import { nextDoseText } from "./wording.ts";

export function NothingToday({
  medicines,
  person,
  day,
  now,
}: {
  medicines: readonly Medicine[];
  person?: ShownPerson;
  day: Today;
  now: string;
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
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
    <NoMedicines person={person} />
  );
}

export function NoMedicines({ person }: { person?: ShownPerson }) {
  const { t } = useLanguage();
  const access = useTrackingAccess();
  const router = useRouter();
  const other = person?.isSelf === false ? person.label : null;
  return (
    <EmptyState
      title={other === null ? t("medicines.empty") : t("people.noMedicines", { name: other })}
      hint={other === null ? t("medicines.emptyHint") : t("people.noMedicinesHint")}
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
