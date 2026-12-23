import { limits, type Dose, type Medicine, type Today } from "@capshug/contracts";
import { expect, test } from "vitest";
import { coveredDoses, planAlarms } from "./plan.ts";

type AlarmMedicine = Pick<Medicine, "id" | "personId" | "alert" | "form" | "status">;
const ana = "00000000-0000-4000-8000-0000000000c1";
const mother = "00000000-0000-4000-8000-0000000000c2";
const varfarina: AlarmMedicine = {
  id: "00000000-0000-4000-8000-0000000000a1",
  personId: ana,
  alert: "alarm",
  form: "pill",
  status: "active",
};
const insulina: AlarmMedicine = {
  id: "00000000-0000-4000-8000-0000000000a2",
  personId: ana,
  alert: "alarm",
  form: "injection",
  status: "active",
};
const losartana: AlarmMedicine = {
  id: "00000000-0000-4000-8000-0000000000a3",
  personId: ana,
  alert: "notification",
  form: "pill",
  status: "active",
};
const paused: AlarmMedicine = {
  id: "00000000-0000-4000-8000-0000000000a4",
  personId: ana,
  alert: "alarm",
  form: "pill",
  status: "paused",
};
const medicines = [varfarina, insulina, losartana, paused];

let made = 0;

function dose(medicineId: string, dueAt: string, changes: Partial<Dose> = {}): Dose {
  made += 1;
  return {
    id: `00000000-0000-4000-8000-${String(made).padStart(12, "0")}`,
    medicineId,
    scheduleId: "00000000-0000-4000-8000-0000000000bb",
    label: null,
    localDue: dueAt.slice(0, 16),
    dueAt,
    amount: 1,
    status: "pending",
    missedAt: null,
    takenAt: null,
    timing: null,
    snoozedUntil: null,
    source: "schedule",
    version: 1,
    ...changes,
  };
}

function day(doses: Dose[], remindersStopAt: string | null = null) {
  const times = [...new Set(doses.map(({ dueAt }) => dueAt))].sort();
  return {
    remindersStopAt,
    groups: times.map((dueAt) => ({
      dueAt,
      time: dueAt.slice(11, 16),
      doses: doses.filter((entry) => entry.dueAt === dueAt),
    })),
  } satisfies Pick<Today, "groups" | "remindersStopAt">;
}

const now = "2026-12-04T09:00:00.000Z";

test("REM-9: the next three days of Alarm doses, one alarm per time, and the doses this phone covers", () => {
  const eight = dose(varfarina.id, "2026-12-04T08:00:00.000Z", { status: "late" });
  const noonPill = dose(varfarina.id, "2026-12-04T12:00:00.000Z");
  const noonShot = dose(insulina.id, "2026-12-04T12:00:00.000Z");
  const noonNotification = dose(losartana.id, "2026-12-04T12:00:00.000Z");
  const thirdDayEight = dose(varfarina.id, "2026-12-07T08:00:00.000Z");
  const thirdDayTen = dose(varfarina.id, "2026-12-07T10:00:00.000Z");
  const plans = planAlarms(
    [day([eight, noonPill, noonShot, noonNotification]), day([eight, thirdDayEight, thirdDayTen])],
    medicines,
    now,
  );
  expect(plans).toEqual([
    {
      id: noonPill.id,
      personIds: [ana],
      at: "2026-12-04T12:00:00.000Z",
      doses: [
        { id: noonPill.id, version: 1 },
        { id: noonShot.id, version: 1 },
      ],
      medicineIds: [varfarina.id, insulina.id],
      verb: "take",
      take: true,
    },
    {
      id: thirdDayEight.id,
      personIds: [ana],
      at: "2026-12-07T08:00:00.000Z",
      doses: [{ id: thirdDayEight.id, version: 1 }],
      medicineIds: [varfarina.id],
      verb: "take",
      take: true,
    },
  ]);
  expect(coveredDoses(plans)).toEqual([noonPill.id, noonShot.id, thirdDayEight.id]);
});

test("REM-9: when a phone reaches its limit, the nearest alarms are the ones it keeps", () => {
  const at = (minute: number) => new Date(Date.parse(now) + minute * 60_000).toISOString();
  const nearest = Array.from({ length: limits.alarmsPerDevice - 1 }, (_, index) =>
    dose(varfarina.id, at(index + 1)),
  );
  const together = [varfarina, insulina].map(({ id }) => dose(id, at(limits.alarmsPerDevice)));
  const last = dose(varfarina.id, at(limits.alarmsPerDevice + 1));
  const plans = planAlarms([day([...nearest, ...together]), day([last])], medicines, now);
  expect(coveredDoses(plans)).toEqual(nearest.map(({ id }) => id));
});

test("REM-9: an injection alarm says Inject, and as-needed doses never ring", () => {
  const shot = dose(insulina.id, "2026-12-04T12:00:00.000Z");
  const asNeeded = dose(varfarina.id, "2026-12-04T13:00:00.000Z", { source: "as_needed" });
  expect(planAlarms([day([shot, asNeeded])], medicines, now)).toEqual([
    expect.objectContaining({ id: shot.id, verb: "inject" }),
  ]);
});

test("#431: after the plan ends, alarms ring without Take for 30 days and then stop, like the pushes", () => {
  const before = dose(varfarina.id, "2026-12-04T12:00:00.000Z");
  const after = dose(varfarina.id, "2026-12-04T20:00:00.000Z");
  const stopsAt = "2026-12-04T15:00:00.000Z";
  expect(planAlarms([day([before, after], stopsAt)], medicines, now)).toEqual([
    expect.objectContaining({ id: before.id, take: false }),
  ]);
});

test("REM-9: a dose already taken or skipped, or of a paused medicine, doesn't ring", () => {
  const taken = dose(varfarina.id, "2026-12-04T12:00:00.000Z", { status: "taken" });
  const skipped = dose(insulina.id, "2026-12-04T12:00:00.000Z", { status: "skipped" });
  const ofPaused = dose(paused.id, "2026-12-04T13:00:00.000Z");
  const due = dose(varfarina.id, "2026-12-04T14:00:00.000Z");
  expect(planAlarms([day([taken, skipped, ofPaused, due])], medicines, now)).toEqual([
    expect.objectContaining({ id: due.id, doses: [{ id: due.id, version: 1 }] }),
  ]);
});

test("REM-10: an alarm carries the same review boundary as Today", () => {
  const noon = dose(varfarina.id, "2026-12-04T12:00:00.000Z", {
    missedAt: "2026-12-04T20:00:00.000Z",
  });
  const other = dose(insulina.id, noon.dueAt);
  const later = dose(varfarina.id, "2026-12-04T20:00:00.000Z");
  expect(planAlarms([day([noon, other, later])], medicines, now)[0]?.doses).toEqual([
    { id: noon.id, version: 1, reviewAt: "2026-12-04T19:12:00.000Z" },
    { id: other.id, version: 1 },
  ]);
});

test("PPL-2: two people's doses at one time ring as one alarm without Take, since iOS shows only one alarm at a time", () => {
  const hers = { ...varfarina, id: "00000000-0000-4000-8000-0000000000a5", personId: mother };
  const noon = "2026-12-04T12:00:00.000Z";
  const own = dose(varfarina.id, noon);
  const herDose = dose(hers.id, noon);
  const herEvening = dose(hers.id, "2026-12-04T20:00:00.000Z");
  const plans = planAlarms([day([own, herDose, herEvening])], [...medicines, hers], now);
  expect(plans).toEqual([
    expect.objectContaining({
      id: own.id,
      personIds: [ana, mother],
      doses: [
        { id: own.id, version: 1 },
        { id: herDose.id, version: 1 },
      ],
      take: false,
    }),
    expect.objectContaining({
      id: herEvening.id,
      personIds: [mother],
      doses: [{ id: herEvening.id, version: 1 }],
      take: true,
    }),
  ]);
  expect(coveredDoses(plans)).toEqual([own.id, herDose.id, herEvening.id]);
});

test("PPL-2: two people in different time zones still share the alarm when the moment is the same", () => {
  const son = { ...varfarina, id: "00000000-0000-4000-8000-0000000000a6", personId: mother };
  const moment = "2026-12-05T02:00:00.000Z";
  const own = dose(varfarina.id, moment);
  const his = dose(son.id, moment);
  expect(planAlarms([day([his]), day([own])], [...medicines, son], now)).toEqual([
    expect.objectContaining({ at: moment, personIds: [mother, ana] }),
  ]);
});

test("PPL-2: doses seconds apart share the alarm too, which rings at the first one", () => {
  const hers = { ...varfarina, id: "00000000-0000-4000-8000-0000000000a7", personId: mother };
  const later = dose(varfarina.id, "2026-12-04T12:00:23.412Z");
  const first = dose(hers.id, "2026-12-04T12:00:00.000Z");
  expect(planAlarms([day([later]), day([first])], [...medicines, hers], now)).toEqual([
    expect.objectContaining({
      at: "2026-12-04T12:00:00.000Z",
      doses: [
        { id: first.id, version: 1 },
        { id: later.id, version: 1 },
      ],
    }),
  ]);
});
