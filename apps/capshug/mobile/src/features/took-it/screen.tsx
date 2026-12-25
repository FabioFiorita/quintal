import { useDay, useTakeDoses } from "@capshug/client";
import { doseVerb, type Dose, type Medicine } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ErrorState,
  ActionScreen,
  NotLoaded,
  MainAction,
  TimeField,
  useClock,
  useLanguage,
  useNow,
  useToday,
} from "../../ui/index.ts";
import { useNamedMedicines } from "../people/people.ts";
import { changeAlert } from "../medicines/change-alert.ts";
import { takenAtFor, wallTimeOf } from "../today/clock-time.ts";
import { DoseHeading } from "../today/dose-heading.tsx";
import { loadProblem, problemMessage } from "../today/problems.ts";

export function TookItScreen({ doseId }: { doseId: string }) {
  const { t } = useLanguage();
  const today = useToday();
  const day = useDay(today);
  const medicines = useNamedMedicines();
  const take = useTakeDoses();
  if (!day.data || !medicines.data) {
    return (
      <NotLoaded
        loads={[day, medicines]}
        label={t("tookIt.title", { context: doseVerb() })}
        notSaved={t("today.notSaved")}
        problem={(error) => loadProblem(t, error)}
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
    return <ErrorState title={t("today.doseGone")} onRetry={() => void day.refetch()} />;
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
  const { t } = useLanguage();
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
      <DoseHeading dose={dose} medicine={medicine} due={(time) => t("today.missedAt", { time })} />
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
