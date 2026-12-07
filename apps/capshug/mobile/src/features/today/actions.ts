import { useSkipDoses, useSnoozeDoses, useTakeDoses, useUndoDoses } from "@capshug/client";
import {
  doseVerb,
  snoozeMinutes,
  type Dose,
  type DoseVerb,
  type Medicine,
  type SnoozeMinutes,
} from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useClock, useLanguage } from "../../ui/index.ts";
import { useWhenSubscribed } from "../paywall/gate.ts";
import { requiresSubscription } from "../paywall/refusal.ts";
import { wallTimeOf } from "./clock-time.ts";
import { problemMessage } from "./problems.ts";
import { takeCheck } from "./take-check.ts";
import { dueTime } from "./wording.ts";

export interface DoseRow {
  readonly dose: Dose;
  readonly medicine: Medicine;
}

export interface Undoable {
  readonly status: "taken" | "skipped";
  readonly doseIds: readonly string[];
  readonly names: readonly string[];
  readonly verb: DoseVerb;
  readonly offeredAt: string;
}

const undoForMilliseconds = 10_000;

const versions = (doses: readonly Dose[]) => doses.map(({ id, version }) => ({ id, version }));

export function useDoseActions(now: string) {
  const { t } = useLanguage();
  const clock = useClock();
  const router = useRouter();
  const take = useTakeDoses();
  const skip = useSkipDoses();
  const undo = useUndoDoses();
  const snooze = useSnoozeDoses();
  const whenSubscribed = useWhenSubscribed();
  const [offered, setOffered] = useState<Undoable>();
  const undoable =
    offered && Date.parse(now) - Date.parse(offered.offeredAt) <= undoForMilliseconds
      ? offered
      : undefined;
  const failed = (error: unknown) => {
    if (requiresSubscription(error)) return;
    Alert.alert(problemMessage(t, error), undefined, [{ text: t("medicines.close") }]);
  };

  function offerUndo(status: Undoable["status"], rows: readonly DoseRow[]) {
    const offer: Undoable = {
      status,
      doseIds: rows.map(({ dose }) => dose.id),
      names: rows.map(({ medicine }) => medicine.name),
      verb: doseVerb(...rows.map(({ medicine }) => medicine.form)),
      offeredAt: new Date().toISOString(),
    };
    setOffered(offer);
    return (error: unknown) => {
      setOffered((current) => (current === offer ? undefined : current));
      failed(error);
    };
  }

  function recordTaken(rows: readonly DoseRow[]) {
    const onError = offerUndo("taken", rows);
    take.mutate(
      { doses: versions(rows.map(({ dose }) => dose)), takenAt: new Date().toISOString() },
      { onError },
    );
  }

  function recordSkipped(rows: readonly DoseRow[]) {
    const onError = offerUndo("skipped", rows);
    skip.mutate({ doses: versions(rows.map(({ dose }) => dose)) }, { onError });
  }

  return {
    undoable,
    undoEndsAt: undoable ? Date.parse(undoable.offeredAt) + undoForMilliseconds : null,
    dismissUndo: () => setOffered(undefined),
    take: whenSubscribed((row: DoseRow) => {
      const { dose, medicine } = row;
      const verb = doseVerb(medicine.form);
      const cancel = { text: t("today.cancel"), style: "cancel" as const };
      const check = takeCheck(dose, medicine.nextDoseAt, new Date().toISOString());
      switch (check.kind) {
        case "early":
          return Alert.alert(
            t("today.earlyTitle", { name: medicine.name, context: verb }),
            t("today.earlyDetail", { time: dueTime(clock, dose) }),
            [
              cancel,
              { text: t("today.takeNow", { context: verb }), onPress: () => recordTaken([row]) },
            ],
          );
        case "veryLate":
          return Alert.alert(
            t("today.veryLateTitle", { name: medicine.name }),
            t("today.veryLateDetail", {
              time: clock.writeTime(wallTimeOf(check.nextDoseAt, dose)),
              context: verb,
            }),
            [
              {
                text: t("today.takeAnyway", { context: verb }),
                onPress: () => recordTaken([row]),
              },
              { text: t("today.useNext", { context: verb }), onPress: () => recordSkipped([row]) },
              cancel,
            ],
          );
        case "take":
          return recordTaken([row]);
      }
    }),
    takeAll: whenSubscribed((rows: readonly DoseRow[]) => recordTaken(rows)),
    skip: whenSubscribed((row: DoseRow) => {
      Alert.alert(
        t("today.skipTitle", { name: row.medicine.name }),
        t("today.skipDetail", { context: doseVerb(row.medicine.form) }),
        [
          { text: t("today.cancel"), style: "cancel" },
          { text: t("today.skip"), style: "destructive", onPress: () => recordSkipped([row]) },
        ],
      );
    }),
    snooze: whenSubscribed((rows: readonly DoseRow[]) => {
      const doses = versions(rows.map(({ dose }) => dose));
      const snoozeFor = (minutes: SnoozeMinutes) =>
        snooze.mutate({ doses, minutes, snoozedAt: new Date().toISOString() }, { onError: failed });
      Alert.alert(t("today.snoozeTitle"), undefined, [
        ...snoozeMinutes.map((minutes) => ({
          text: t(`today.snooze${minutes}`),
          onPress: () => snoozeFor(minutes),
        })),
        { text: t("today.cancel"), style: "cancel" as const },
      ]);
    }),
    tookIt: whenSubscribed((row: DoseRow) => router.navigate(`/doses/${row.dose.id}/taken`)),
    undo(done: readonly Dose[]) {
      if (!undoable) return;
      if (Date.now() - Date.parse(undoable.offeredAt) > undoForMilliseconds) {
        setOffered(undefined);
        return;
      }
      const ids = new Set(undoable.doseIds);
      const doses = done.filter(({ id }) => ids.has(id));
      setOffered(undefined);
      if (doses.length > 0) undo.mutate({ doses: versions(doses) }, { onError: failed });
    },
  };
}

export type DoseActions = ReturnType<typeof useDoseActions>;
