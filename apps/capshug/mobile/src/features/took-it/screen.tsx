import { useDay, useIsOffline, useMedicines, useTakeDoses } from "@capshug/client";
import { doseVerb, type Dose, type Medicine } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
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
import { takenAtFor, wallTimeOf } from "../today/clock-time.ts";
import { loadProblem, problemMessage } from "../today/problems.ts";
import { doseFacts, dueTime } from "../today/wording.ts";

export function TookItScreen({ doseId }: { doseId: string }) {
  const { t } = useLanguage();
  const today = useToday();
  const day = useDay(today);
  const medicines = useMedicines();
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
          if (medicines.isError) void medicines.refetch();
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
  return <TookItForm dose={dose} medicine={medicine} take={take} />;
}

function TookItForm({
  dose,
  medicine,
  take,
}: {
  dose: Dose;
  medicine: Medicine;
  take: ReturnType<typeof useTakeDoses>;
}) {
  const { t, locale } = useLanguage();
  const clock = useClock();
  const router = useRouter();
  const now = useNow();
  const offline = useIsOffline();
  const [time, setTime] = useState(() => wallTimeOf(now, dose));
  const [invalid, setInvalid] = useState(false);
  const takenAt = takenAtFor(time, dose, now);
  const context = doseVerb(medicine.form);

  function save() {
    if (takenAt === null) {
      setInvalid(true);
      return;
    }
    take.mutate(
      { doses: [{ id: dose.id, version: dose.version }], takenAt },
      { onSuccess: () => router.back() },
    );
    if (offline) router.back();
  }

  return (
    <ActionScreen>
      <Stack.Screen options={{ title: t("tookIt.title", { context }) }} />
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
        label={t("tookIt.when", { context })}
        value={time}
        onChange={(value) => {
          setTime(value);
          setInvalid(false);
        }}
        error={invalid ? t("tookIt.afterNow") : undefined}
      />
      {take.isError ? <Text variant="error">{problemMessage(t, take.error)}</Text> : null}
      <MainAction
        label={
          takenAt === null
            ? t("tookIt.title", { context })
            : t("tookIt.save", { time: clock.writeTime(time), context })
        }
        loading={take.isPending || take.isSuccess}
        onPress={save}
      />
    </ActionScreen>
  );
}
