import { isOnDay } from "@capshug/client";
import { doseWindows, type Dose, type Medicine, type Today } from "@capshug/contracts";

const minute = 60_000;

export interface LaterGroup {
  readonly dueAt: string;
  readonly time: string;
  readonly doses: readonly Dose[];
  readonly personId?: string;
}

export interface TodayPlan {
  readonly dueNow: readonly Dose[];
  readonly missed: readonly Dose[];
  readonly later: readonly LaterGroup[];
  readonly done: readonly Dose[];
  readonly left: number;
}

export function nextScheduledDose(medicines: readonly Medicine[], now: string) {
  return (
    medicines
      .flatMap(({ nextDoseAt }) =>
        nextDoseAt !== null && Date.parse(nextDoseAt) > Date.parse(now) ? [nextDoseAt] : [],
      )
      .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null
  );
}

function isMissedBy(dose: Dose, now: string) {
  return dose.missedAt !== null && Date.parse(dose.missedAt) <= Date.parse(now);
}

export function isLateBy(dose: Dose, now: string) {
  return Date.parse(now) - Date.parse(dose.dueAt) > doseWindows.lateAfterMinutes * minute;
}

function isDueBy(dose: Dose, now: string) {
  return Date.parse(dose.dueAt) <= Date.parse(now);
}

const byDue = (a: Dose, b: Dose) => Date.parse(a.dueAt) - Date.parse(b.dueAt);

export function dayWith(day: Today, shows: (dose: Dose) => boolean): Today {
  return {
    ...day,
    groups: day.groups
      .map((group) => ({ ...group, doses: group.doses.filter(shows) }))
      .filter(({ doses }) => doses.length > 0),
    missed: day.missed.filter(shows),
    done: day.done.filter(shows),
  };
}

export function todayPlan(day: Today, now: string): TodayPlan {
  const open = day.groups.map((group) => ({
    ...group,
    doses: group.doses.filter((dose) => !isMissedBy(dose, now)),
  }));
  const dueNow = open.flatMap(({ doses }) => doses.filter((dose) => isDueBy(dose, now)));
  const later = open
    .map((group) => ({ ...group, doses: group.doses.filter((dose) => !isDueBy(dose, now)) }))
    .filter(({ doses }) => doses.length > 0);
  const missed = [
    ...day.missed,
    ...day.groups.flatMap(({ doses }) =>
      doses.filter((dose) => isMissedBy(dose, now) && isOnDay(dose, day)),
    ),
  ].sort(byDue);
  return {
    dueNow,
    missed,
    later,
    done: day.done,
    left: dueNow.length + later.reduce((count, { doses }) => count + doses.length, 0),
  };
}

export function laterByPerson(
  later: readonly LaterGroup[],
  personIds: readonly string[],
  personOf: (dose: Dose) => string | undefined,
): readonly LaterGroup[] {
  return later.flatMap((group) =>
    personIds.flatMap((personId) => {
      const doses = group.doses.filter((dose) => personOf(dose) === personId);
      const [first] = doses;
      return first ? [{ ...group, personId, time: first.localDue.slice(11), doses }] : [];
    }),
  );
}

export function laterKey({ dueAt, personId }: LaterGroup) {
  return personId === undefined ? dueAt : `${dueAt} ${personId}`;
}

const fewLaterDoses = 5;

export function laterOpenAtFirst({ dueNow, later }: TodayPlan): ReadonlySet<string> {
  const count = later.reduce((total, { doses }) => total + doses.length, 0);
  if (count <= fewLaterDoses) return new Set(later.map(laterKey));
  if (dueNow.length > 0) return new Set();
  return new Set(later.filter(({ dueAt }) => dueAt === later[0]?.dueAt).map(laterKey));
}

export function nextChangeAt(day: Today, now: string): string | null {
  const at = Date.parse(now);
  const changes = day.groups
    .flatMap(({ doses }) => doses)
    .flatMap((dose) => {
      const due = Date.parse(dose.dueAt);
      return [
        due,
        due + doseWindows.lateAfterMinutes * minute,
        dose.missedAt === null ? Number.POSITIVE_INFINITY : Date.parse(dose.missedAt),
      ];
    })
    .filter((change) => change > at);
  const next = Math.min(...changes);
  return Number.isFinite(next) ? new Date(next).toISOString() : null;
}

export function snoozedUntil(dueNow: readonly Dose[], now: string) {
  const snoozed = dueNow
    .flatMap((dose) =>
      dose.snoozedUntil !== null && Date.parse(dose.snoozedUntil) > Date.parse(now)
        ? [{ dose, until: dose.snoozedUntil }]
        : [],
    )
    .sort((a, b) => Date.parse(a.until) - Date.parse(b.until));
  return snoozed[0] ?? null;
}
