import { useSkipDoses, useSnoozeDoses, useTakeDoses, useUndoDoses } from "@capshug/client";
import {
  doseVerb,
  snoozeMinutes,
  type Dose,
  type DoseChanges,
  type DoseVerb,
  type Medicine,
  type SnoozeMinutes,
} from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useClock, useLanguage } from "../../ui/index.ts";
import { useWhenSubscribed } from "../paywall/gate.ts";
import { changeAlert } from "../medicines/change-alert.ts";
import { wallTimeOf } from "./clock-time.ts";
import { problemMessage } from "./problems.ts";
import { takeCheck } from "./take-check.ts";
import { dueTime } from "./wording.ts";

export interface DoseRow {
  readonly dose: Dose;
  readonly medicine: Medicine;
}

export interface Undoable {
  readonly recording: Promise<DoseChanges>;
  readonly status: "taken" | "skipped";
  readonly doses: readonly Dose[];
  readonly date: string;
  readonly names: readonly string[];
  readonly verb: DoseVerb;
  readonly offeredAt: string;
}

const undoForMilliseconds = 10_000;

const versions = (doses: readonly Dose[]) => doses.map(({ id, version }) => ({ id, version }));

export function useDoseActions(now: string, date: string, timeZone: string | null) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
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
  const failed = changeAlert(t, problemMessage);

  function offerUndo(
    status: Undoable["status"],
    rows: readonly DoseRow[],
    recording: Promise<DoseChanges>,
  ) {
    const offeredAt = new Date().toISOString();
    const offer = (selected: readonly DoseRow[]): Undoable => ({
      status,
      recording,
      date,
      doses: selected.map(({ dose }) => ({ ...dose, status, version: dose.version + 1 })),
      names: selected.map(({ medicine }) => medicine.name),
      verb: doseVerb(...selected.map(({ medicine }) => medicine.form)),
      offeredAt,
    });
    const pending = offer(rows);
    setOffered(pending);
    void recording.then(
      ({ applied }) => {
        const confirmed = rows.filter(({ dose }) => applied?.includes(dose.id));
        setOffered((current) =>
          current === pending ? (confirmed.length ? offer(confirmed) : undefined) : current,
        );
      },
      (error: unknown) => {
        setOffered((current) => (current === pending ? undefined : current));
        failed(error);
      },
    );
  }

  function recordTaken(rows: readonly DoseRow[]) {
    haptics.tap("success");
    offerUndo(
      "taken",
      rows,
      take.mutateAsync({
        doses: versions(rows.map(({ dose }) => dose)),
        takenAt: new Date().toISOString(),
      }),
    );
  }

  function recordSkipped(rows: readonly DoseRow[]) {
    haptics.tap("tick");
    offerUndo("skipped", rows, skip.mutateAsync({ doses: versions(rows.map(({ dose }) => dose)) }));
  }

  return {
    undoable,
    undoEndsAt: undoable ? Date.parse(undoable.offeredAt) + undoForMilliseconds : null,
    dismissUndo: () => setOffered(undefined),
    take: whenSubscribed((row: DoseRow) => {
      const { dose, medicine } = row;
      const verb = doseVerb(medicine.form);
      const cancel = { text: t("today.cancel"), style: "cancel" as const };
      const schedule = medicine.schedules.find(({ id }) => id === dose.scheduleId);
      const check = takeCheck(dose, medicine.nextDoseAt, new Date().toISOString(), schedule?.kind);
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
        case "veryLate": {
          const time = clock.writeTime(wallTimeOf(check.nextDoseAt, dose, timeZone));
          return Alert.alert(
            t("today.veryLateTitle", { name: medicine.name }),
            t("today.veryLateDetail", { time, context: verb }),
            [
              {
                text: t("today.takeAnyway", { context: verb }),
                onPress: () => recordTaken([row]),
              },
              { text: t("today.skipAndWait", { time }), onPress: () => recordSkipped([row]) },
              cancel,
            ],
          );
        }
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
      const snoozeFor = (minutes: SnoozeMinutes) => {
        haptics.tap("tick");
        void snooze
          .mutateAsync({ doses, minutes, snoozedAt: new Date().toISOString() })
          .catch(failed);
      };
      Alert.alert(t("today.snoozeTitle"), undefined, [
        ...snoozeMinutes.map((minutes) => ({
          text: t(`today.snooze${minutes}`),
          onPress: () => snoozeFor(minutes),
        })),
        { text: t("today.cancel"), style: "cancel" as const },
      ]);
    }),
    tookIt: whenSubscribed((row: DoseRow) => router.navigate(`/doses/${row.dose.id}/taken`)),
    undo() {
      if (!undoable) return;
      if (Date.now() - Date.parse(undoable.offeredAt) > undoForMilliseconds) {
        setOffered(undefined);
        return;
      }
      haptics.tap("tick");
      setOffered(undefined);
      void undo
        .mutateAsync({
          doses: versions(undoable.doses),
          restore: { recording: undoable.recording, date: undoable.date, doses: undoable.doses },
        })
        .catch(failed);
    },
  };
}

export type DoseActions = ReturnType<typeof useDoseActions>;
