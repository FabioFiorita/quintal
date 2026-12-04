import { useDay, useIsOffline, useMedicines, useTakeDoses } from "@capshug/client";
import type { Dose, Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Button,
  ErrorState,
  FormScreen,
  Loading,
  Text,
  TimeField,
  unreadable,
  useLanguage,
  useNow,
  useToday,
  writeTime,
  type Typed,
} from "../../ui/index.ts";
import { takenAtFor, wallTimeOf } from "../today/clock-time.ts";
import { loadProblem, problemMessage } from "../today/problems.ts";
import { doseDetail, dueTime } from "../today/wording.ts";

export function TookItScreen({ doseId }: { doseId: string }) {
  const { t } = useLanguage();
  const today = useToday();
  const day = useDay(today);
  const medicines = useMedicines();
  const take = useTakeDoses();
  if (day.isPending || medicines.isPending) return <Loading label={t("tookIt.title")} />;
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
  const router = useRouter();
  const now = useNow();
  const offline = useIsOffline();
  const [time, setTime] = useState<Typed<string>>(() => wallTimeOf(now, dose));
  const [invalid, setInvalid] = useState(false);
  const readable = time === null || time === unreadable ? null : time;
  const takenAt = readable === null ? null : takenAtFor(readable, dose, now);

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
    <FormScreen>
      <Text variant="heading">{medicine.name}</Text>
      <Text variant="quiet">
        {doseDetail(
          t,
          locale,
          dose,
          medicine,
          t("today.missedAt", { time: dueTime(locale, dose) }),
        )}
      </Text>
      <TimeField
        label={t("tookIt.when")}
        value={time}
        onChange={(value) => {
          setTime(value);
          setInvalid(false);
        }}
        error={invalid ? t("tookIt.invalid", { example: writeTime("08:40", locale) }) : undefined}
      />
      {take.isError ? <Text variant="error">{problemMessage(t, take.error)}</Text> : null}
      <Button
        label={
          readable === null || takenAt === null
            ? t("tookIt.title")
            : t("tookIt.save", { time: writeTime(readable, locale) })
        }
        disabled={take.isPending}
        onPress={save}
      />
    </FormScreen>
  );
}
