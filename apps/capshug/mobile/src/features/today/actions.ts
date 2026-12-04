import { useSkipDoses, useTakeDoses, useUndoDoses } from "@capshug/client";
import type { Dose, Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useLanguage } from "../../ui/index.ts";
import { writeTime } from "../../ui/dates.ts";
import { wallTimeOf } from "./clock-time.ts";
import { problemMessage } from "./problems.ts";
import { takeCheck } from "./take-check.ts";
import { dueTime } from "./wording.ts";

export interface DoseRow {
  readonly dose: Dose;
  readonly medicine: Medicine;
}

export interface Undoable {
  readonly key: number;
  readonly status: "taken" | "skipped";
  readonly doseIds: readonly string[];
  readonly names: readonly string[];
}

const versions = (doses: readonly Dose[]) => doses.map(({ id, version }) => ({ id, version }));

export function useDoseActions() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const take = useTakeDoses();
  const skip = useSkipDoses();
  const undo = useUndoDoses();
  const [undoable, setUndoable] = useState<Undoable>();
  const failed = (error: unknown) =>
    Alert.alert(problemMessage(t, error), undefined, [{ text: t("medicines.close") }]);

  function offerUndo(status: Undoable["status"], rows: readonly DoseRow[]) {
    setUndoable({
      key: (undoable?.key ?? 0) + 1,
      status,
      doseIds: rows.map(({ dose }) => dose.id),
      names: rows.map(({ medicine }) => medicine.name),
    });
  }

  function recordTaken(rows: readonly DoseRow[]) {
    take.mutate(
      { doses: versions(rows.map(({ dose }) => dose)), takenAt: new Date().toISOString() },
      { onError: failed },
    );
    offerUndo("taken", rows);
  }

  function recordSkipped(rows: readonly DoseRow[]) {
    skip.mutate({ doses: versions(rows.map(({ dose }) => dose)) }, { onError: failed });
    offerUndo("skipped", rows);
  }

  return {
    undoable,
    dismissUndo: () => setUndoable(undefined),
    take(row: DoseRow) {
      const { dose, medicine } = row;
      const cancel = { text: t("today.cancel"), style: "cancel" as const };
      switch (takeCheck(dose, new Date().toISOString())) {
        case "early":
          return Alert.alert(
            t("today.earlyTitle", { name: medicine.name }),
            t("today.earlyDetail", { time: dueTime(locale, dose) }),
            [cancel, { text: t("today.takeNow"), onPress: () => recordTaken([row]) }],
          );
        case "veryLate":
          return Alert.alert(
            t("today.veryLateTitle", { name: medicine.name }),
            t("today.veryLateDetail", {
              time: writeTime(wallTimeOf(dose.missedAt ?? dose.dueAt, dose), locale),
            }),
            [
              { text: t("today.takeAnyway"), onPress: () => recordTaken([row]) },
              { text: t("today.useNext"), onPress: () => recordSkipped([row]) },
              cancel,
            ],
          );
        case "take":
          return recordTaken([row]);
      }
    },
    takeAll: (rows: readonly DoseRow[]) => recordTaken(rows),
    skip(row: DoseRow) {
      Alert.alert(t("today.skipTitle", { name: row.medicine.name }), t("today.skipDetail"), [
        { text: t("today.cancel"), style: "cancel" },
        { text: t("today.skip"), style: "destructive", onPress: () => recordSkipped([row]) },
      ]);
    },
    tookIt: (row: DoseRow) => router.push(`/doses/${row.dose.id}/taken`),
    undo(done: readonly Dose[]) {
      if (!undoable) return;
      const ids = new Set(undoable.doseIds);
      const doses = done.filter(({ id }) => ids.has(id));
      setUndoable(undefined);
      if (doses.length > 0) undo.mutate({ doses: versions(doses) }, { onError: failed });
    },
  };
}

export type DoseActions = ReturnType<typeof useDoseActions>;
