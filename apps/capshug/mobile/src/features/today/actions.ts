import {
  resolvedDose,
  useSkipDoses,
  useSnoozeDoses,
  useTakeDoses,
  useUndoDoses,
  type Resolution,
} from "@capshug/client";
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
import { Alert, Platform, type AlertButton } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useClock, useLanguage } from "../../ui/index.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { changeAlert } from "../medicines/change-alert.ts";
import { wallTimeOf } from "./clock-time.ts";
import { problemMessage } from "./problems.ts";
import { takeCheck } from "./take-check.ts";
import { dueTime, spokenRow } from "./wording.ts";

function confirmDose(title: string, detail: string, buttons: AlertButton[]) {
  if (Platform.OS === "android") Alert.alert("", `${title}\n\n${detail}`, buttons);
  else Alert.alert(title, detail, buttons);
}

export interface DoseRow {
  readonly dose: Dose;
  readonly medicine: Medicine;
  readonly timeZone: string | null;
  readonly other?: string;
  readonly tag?: string;
}

function checkRow({ medicine, dose }: DoseRow, at: string) {
  const schedule = medicine.schedules.find(({ id }) => id === dose.scheduleId);
  return takeCheck(dose, medicine.nextDoseAt, at, schedule?.kind);
}

export function canTakeTogether(rows: readonly DoseRow[], at: string) {
  return rows.length > 1 && rows.every((row) => checkRow(row, at).kind === "take");
}

export interface Undoable {
  readonly status: Resolution["status"];
  readonly doses: readonly Dose[];
  readonly date: string;
  readonly names: readonly string[];
  readonly verb: DoseVerb;
  readonly other?: string;
  readonly offeredAt: string;
}

const undoForMilliseconds = 10_000;

const versions = (doses: readonly Dose[]) => doses.map(({ id, version }) => ({ id, version }));

export function useDoseActions(now: string, date: string) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const clock = useClock();
  const router = useRouter();
  const take = useTakeDoses();
  const skip = useSkipDoses();
  const undo = useUndoDoses();
  const snooze = useSnoozeDoses();
  const access = useTrackingAccess();
  const [offered, setOffered] = useState<Undoable>();
  const undoable =
    offered && Date.parse(now) - Date.parse(offered.offeredAt) <= undoForMilliseconds
      ? offered
      : undefined;
  const failed = changeAlert(t, problemMessage);

  const detailFor = ({ other }: DoseRow, detail: string) =>
    other ? `${t("people.for", { name: other })}. ${detail}` : detail;

  function offerUndo(
    resolution: Resolution,
    rows: readonly DoseRow[],
    recording: Promise<DoseChanges>,
  ) {
    const offeredAt = new Date().toISOString();
    const offer = (selected: readonly DoseRow[]): Undoable => ({
      status: resolution.status,
      date,
      doses: selected.map(({ dose }) => resolvedDose(dose, resolution)),
      names: selected.map(({ medicine }) => spokenRow(medicine)),
      verb: doseVerb(...selected.map(({ medicine }) => medicine.form)),
      other: selected[0]?.other,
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
    const takenAt = new Date().toISOString();
    offerUndo(
      { status: "taken", takenAt },
      rows,
      take.mutateAsync({ doses: versions(rows.map(({ dose }) => dose)), takenAt }),
    );
  }

  function recordSkipped(rows: readonly DoseRow[]) {
    haptics.tap("tick");
    offerUndo(
      { status: "skipped" },
      rows,
      skip.mutateAsync({ doses: versions(rows.map(({ dose }) => dose)) }),
    );
  }

  return {
    undoable,
    undoEndsAt: undoable ? Date.parse(undoable.offeredAt) + undoForMilliseconds : null,
    dismissUndo: () => setOffered(undefined),
    take: access.track((row: DoseRow) => {
      const { dose, medicine } = row;
      const verb = doseVerb(medicine.form);
      const cancel = { text: t("app.cancel"), style: "cancel" as const };
      const check = checkRow(row, new Date().toISOString());
      switch (check.kind) {
        case "early":
          return confirmDose(
            t("today.earlyTitle", { name: spokenRow(medicine), context: verb }),
            detailFor(row, t("today.earlyDetail", { time: dueTime(clock, dose) })),
            [
              cancel,
              { text: t("today.takeNow", { context: verb }), onPress: () => recordTaken([row]) },
            ],
          );
        case "veryLate": {
          const time = clock.writeTime(wallTimeOf(check.nextDoseAt, dose, row.timeZone));
          return confirmDose(
            t(row.other ? "today.veryLateTitleFor" : "today.veryLateTitle", {
              name: spokenRow(medicine),
            }),
            detailFor(row, t("today.veryLateDetail", { time, context: verb })),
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
    takeAll: access.track((rows: readonly DoseRow[]) => {
      if (!canTakeTogether(rows, new Date().toISOString())) {
        Alert.alert(t("today.reviewSeparately"));
        return;
      }
      recordTaken(rows);
    }),
    skip: access.track((row: DoseRow) => {
      confirmDose(
        t("today.skipTitle", { name: spokenRow(row.medicine) }),
        detailFor(row, t("today.skipDetail", { context: doseVerb(row.medicine.form) })),
        [
          { text: t("app.cancel"), style: "cancel" },
          { text: t("today.skip"), style: "destructive", onPress: () => recordSkipped([row]) },
        ],
      );
    }),
    snooze: access.track((rows: readonly DoseRow[]) => {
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
        { text: t("app.cancel"), style: "cancel" as const },
      ]);
    }),
    tookIt: access.track((row: DoseRow) => router.navigate(`/doses/${row.dose.id}/taken`)),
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
          restore: { date: undoable.date, doses: undoable.doses },
        })
        .catch(failed);
    },
  };
}

export type DoseActions = ReturnType<typeof useDoseActions>;
