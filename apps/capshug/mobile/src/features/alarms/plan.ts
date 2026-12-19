import {
  doseReminderAt,
  doseVerb,
  limits,
  takeWindow,
  type DoseVerb,
  type Medicine,
  type Today,
} from "@capshug/contracts";

export const alarmHorizonDays = 3;

export interface PlannedAlarm {
  id: string;
  at: string;
  doses: { id: string; version: number; reviewAt?: string }[];
  medicineIds: string[];
  verb: DoseVerb;
  take: boolean;
}

type AlarmMedicine = Pick<Medicine, "id" | "alert" | "form" | "status"> &
  Partial<Pick<Medicine, "schedules">>;

export function planAlarms(
  days: readonly Pick<Today, "groups" | "remindersStopAt">[],
  medicines: readonly AlarmMedicine[],
  now: string,
): PlannedAlarm[] {
  const byId = new Map(
    medicines
      .filter(({ status }) => status === "active")
      .map((medicine) => [medicine.id, medicine]),
  );
  const until = Date.parse(now) + alarmHorizonDays * 24 * 60 * 60 * 1000;
  const pending = days
    .flatMap((day) => day.groups.flatMap((group) => group.doses))
    .filter((dose) => dose.status === "pending")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const seen = new Set<string>();
  const plans: PlannedAlarm[] = [];
  let covered = 0;
  for (const { groups, remindersStopAt } of days) {
    for (const group of groups) {
      const at = Date.parse(group.dueAt);
      if (at <= Date.parse(now) || at > until) continue;
      const reminder = doseReminderAt(group.dueAt, remindersStopAt);
      if (reminder === "none") continue;
      const doses = group.doses.filter(
        (dose) =>
          !seen.has(dose.id) &&
          dose.status === "pending" &&
          dose.source === "schedule" &&
          byId.get(dose.medicineId)?.alert === "alarm",
      );
      if (doses.length === 0) continue;
      if (covered + doses.length > limits.alarmsPerDevice) return plans;
      for (const { id } of doses) seen.add(id);
      covered += doses.length;
      const medicineIds = [...new Set(doses.map(({ medicineId }) => medicineId))];
      const ids = doses.map(({ id }) => id).sort();
      plans.push({
        id: ids[0] ?? "",
        at: group.dueAt,
        doses: doses.map((dose) => {
          const { id, version, medicineId, scheduleId } = dose;
          const kind = byId
            .get(medicineId)
            ?.schedules?.find((schedule) => schedule.id === scheduleId)?.kind;
          const next = pending.find(
            (item) => item.medicineId === medicineId && item.dueAt > dose.dueAt,
          );
          const { until } = takeWindow(dose, next?.dueAt ?? null, kind);
          return until === null
            ? { id, version }
            : { id, version, reviewAt: new Date(until).toISOString() };
        }),
        medicineIds,
        verb: doseVerb(...medicineIds.flatMap((id) => byId.get(id)?.form ?? [])),
        take: reminder === "with_actions",
      });
    }
  }
  return plans.sort((a, b) => a.at.localeCompare(b.at));
}

export function coveredDoses(plans: readonly PlannedAlarm[]) {
  return plans.flatMap(({ doses }) => doses.map(({ id }) => id));
}
