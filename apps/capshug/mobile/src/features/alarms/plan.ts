import {
  doseReminderAt,
  doseVerb,
  limits,
  takeWindow,
  type Dose,
  type DoseVerb,
  type Medicine,
  type Today,
} from "@capshug/contracts";

export const alarmHorizonDays = 3;

export interface PlannedAlarm {
  id: string;
  personIds: string[];
  at: string;
  doses: { id: string; version: number; reviewAt?: string }[];
  medicineIds: string[];
  verb: DoseVerb;
  take: boolean;
}

type AlarmMedicine = Pick<Medicine, "id" | "personId" | "alert" | "form" | "status"> &
  Partial<Pick<Medicine, "schedules">>;

function alarmDose(dose: Dose, medicine: AlarmMedicine | undefined, pending: readonly Dose[]) {
  const { id, version, medicineId, scheduleId, dueAt } = dose;
  const kind = medicine?.schedules?.find((schedule) => schedule.id === scheduleId)?.kind;
  const next = pending.find((item) => item.medicineId === medicineId && item.dueAt > dueAt);
  const { until } = takeWindow(dose, next?.dueAt ?? null, kind);
  return until === null
    ? { id, version }
    : { id, version, reviewAt: new Date(until).toISOString() };
}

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
  const ringing = new Map<string, { dose: Dose; take: boolean }>();
  for (const { groups, remindersStopAt } of days) {
    for (const { dueAt, doses } of groups) {
      const at = Date.parse(dueAt);
      if (at <= Date.parse(now) || at > until) continue;
      const reminder = doseReminderAt(dueAt, remindersStopAt);
      if (reminder === "none") continue;
      for (const dose of doses) {
        if (
          dose.status === "pending" &&
          dose.source === "schedule" &&
          byId.get(dose.medicineId)?.alert === "alarm"
        )
          ringing.set(dose.id, { dose, take: reminder === "with_actions" });
      }
    }
  }
  const byTime = [
    ...Map.groupBy(ringing.values(), ({ dose }) => Math.floor(Date.parse(dose.dueAt) / 60_000)),
  ].sort(([a], [b]) => a - b);
  const plans: PlannedAlarm[] = [];
  let covered = 0;
  for (const [, together] of byTime) {
    if (covered + together.length > limits.alarmsPerDevice) return plans;
    covered += together.length;
    const doses = together
      .map(({ dose }) => dose)
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
    const at = doses[0]?.dueAt ?? "";
    const medicineIds = [...new Set(doses.map(({ medicineId }) => medicineId))];
    const personIds = [...new Set(medicineIds.flatMap((id) => byId.get(id)?.personId ?? []))];
    plans.push({
      id: doses.map(({ id }) => id).sort()[0] ?? "",
      personIds,
      at,
      doses: doses.map((dose) => alarmDose(dose, byId.get(dose.medicineId), pending)),
      medicineIds,
      verb: doseVerb(...medicineIds.flatMap((id) => byId.get(id)?.form ?? [])),
      take: personIds.length === 1 && together.every(({ take }) => take),
    });
  }
  return plans;
}

export function coveredDoses(plans: readonly PlannedAlarm[]) {
  return plans.flatMap(({ doses }) => doses.map(({ id }) => id));
}
