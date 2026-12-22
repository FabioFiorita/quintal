import { useDay, useTakeDoses } from "@capshug/client";
import { doseVerb, type Dose, type Medicine } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ErrorState,
  Facts,
  ActionScreen,
  Loading,
  MainAction,
  Text,
  TimeField,
  useClock,
  useLanguage,
  useNow,
  useToday,
  detailList,
} from "../../ui/index.ts";
import { useNamedMedicines } from "../people/people.ts";
import { changeAlert } from "../medicines/change-alert.ts";
import { takenAtFor, wallTimeOf } from "../today/clock-time.ts";
import { loadProblem, problemMessage } from "../today/problems.ts";
import { doseFacts, dueTime } from "../today/wording.ts";

export function TookItScreen({ doseId }: { doseId: string }) {
  const { t } = useLanguage();
  const today = useToday();
  const day = useDay(today);
  const medicines = useNamedMedicines();
  const take = useTakeDoses();
  if (day.isPending || medicines.isPending)
    return <Loading label={t("tookIt.title", { context: doseVerb() })} />;
  if (!day.data || !medicines.data) {
    return (
      <ErrorState
        title={loadProblem(t, day.error ?? medicines.error)}
        retryLabel={t("app.retry")}
        onRetry={() => {
          if (day.isError) void day.refetch();
          if (medicines.isError) medicines.refetch();
        }}
      />
    );
  }
  const taking = take.isPending || take.isSuccess;
  const dose = [
    ...day.data.missed,
    ...day.data.groups.flatMap(({ doses }) => doses),
    ...(taking ? day.data.done : []),
  ].find(({ id }) => id === doseId);
  const medicine = medicines.data.find(({ id }) => id === dose?.medicineId);
  if (!dose || !medicine) {
    return (
      <ErrorState
        title={t("today.doseGone")}
        retryLabel={t("app.retry")}
        onRetry={() => void day.refetch()}
      />
    );
  }
  const other = medicines.people.find(({ id, isSelf }) => id === medicine.personId && !isSelf);
  return (
    <TookItForm
      timeZone={other?.timeZone ?? day.data.timeZone}
      person={other?.label}
      dose={dose}
      medicine={medicine}
      take={take}
    />
  );
}

function TookItForm({
  timeZone,
  person,
  dose,
  medicine,
  take,
}: {
  timeZone: string | null;
  person: string | undefined;
  dose: Dose;
  medicine: Medicine;
  take: ReturnType<typeof useTakeDoses>;
}) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const clock = useClock();
  const router = useRouter();
  const now = useNow();
  const [time, setTime] = useState(() => wallTimeOf(now, dose, timeZone));
  const [invalid, setInvalid] = useState(false);
  const takenAt = takenAtFor(time, dose, now, timeZone);
  const context = doseVerb(medicine.form);

  const title =
    person === undefined
      ? t("tookIt.title", { context })
      : t("tookIt.titleFor", { person, context });

  function save() {
    if (takenAt === null) {
      setInvalid(true);
      return;
    }
    haptics.tap("success");
    void take
      .mutateAsync({ doses: [{ id: dose.id, version: dose.version }], takenAt })
      .catch(changeAlert(t, problemMessage));
    router.back();
  }

  return (
    <ActionScreen>
      <Stack.Screen options={{ title }} />
      <View className="gap-0.5">
        <Text variant="name">{medicine.name}</Text>
        <Facts
          facts={[
            medicine.strength,
            ...detailList(
              doseFacts(
                t,
                locale,
                dose,
                medicine,
                t("today.missedAt", { time: dueTime(clock, dose) }),
              ),
            ),
          ].filter((fact): fact is string => Boolean(fact))}
        />
      </View>
      <TimeField
        label={
          person === undefined
            ? t("tookIt.when", { context })
            : t("tookIt.whenFor", { person, context })
        }
        value={time}
        onChange={(value) => {
          setTime(value);
          setInvalid(false);
        }}
        error={invalid ? t("tookIt.afterNow") : undefined}
      />
      <MainAction
        label={
          takenAt === null
            ? title
            : t(person === undefined ? "tookIt.save" : "tookIt.saveFor", {
                time: clock.writeTime(time),
                context,
              })
        }
        onPress={save}
      />
    </ActionScreen>
  );
}
