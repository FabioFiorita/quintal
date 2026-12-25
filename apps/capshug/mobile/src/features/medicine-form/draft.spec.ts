import { createLocalCapshugClient } from "@capshug/client/local";
import type { ScheduleInput } from "@capshug/contracts";
import { describe, expect, test } from "vitest";
import {
  courseEndDraftOf,
  courseEndInput,
  createInput,
  inputFor,
  medicineDraftOf,
  newDoseTime,
  newMedicineDraft,
  newMedicineDraftOf,
  newSchedule,
  repetitionOf,
  updateInput,
  type NewMedicineDraft,
  type ScheduleDraft,
} from "./draft.ts";

const today = "2026-12-04";
const id = "00000000-0000-4000-8000-0000000000aa";

function localClient() {
  let made = 0;
  let ticks = 0;
  return createLocalCapshugClient({
    now: () => new Date(Date.UTC(2026, 11, 4, 12, (ticks += 1))).toISOString(),
    newId: () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`,
  });
}

function draft(changes: Partial<NewMedicineDraft> = {}): NewMedicineDraft {
  return { ...newMedicineDraft("s1", "t1", today, "en"), name: "Losartana", ...changes };
}

function schedule(changes: Partial<ScheduleDraft>): ScheduleDraft {
  return { ...newSchedule("s1", "t1", today), ...changes };
}

const times = (...entries: [string, string][]) =>
  entries.map(([time, amount], row) => ({ key: `t${row}`, time, amount }));

describe("turning the medicine form into a new medicine", () => {
  test("ADD-7: three daily times and a 7-day course, in one schedule", () => {
    const checked = createInput(
      draft({
        strength: " 50 mg ",
        stock: "30",
        schedules: [schedule({ times: times(["08:00", "1"], ["14:00", "1"], ["20:00", "1"]) })],
        courseEnd: { lastDay: "2026-12-10", stopAt: "" },
      }),
      id,
      today,
    );
    expect(checked).toMatchObject({
      ok: true,
      input: {
        id,
        name: "Losartana",
        strength: "50 mg",
        form: "pill",
        color: "blue",
        alert: "notification",
        stock: 30,
        courseEndsAtStock: null,
        schedules: [
          {
            id: "s1",
            kind: "times",
            startsOn: today,
            label: null,
            every: 1,
            unit: "day",
            weekdays: null,
            cycle: null,
            times: [
              { time: "08:00", amount: 1 },
              { time: "14:00", amount: 1 },
              { time: "20:00", amount: 1 },
            ],
          },
        ],
      },
    });
    const end = checked.ok ? checked.input.courseEndsAt : null;
    expect(new Date(end ?? "")).toEqual(new Date(2026, 11, 11));
  });

  test("STK-7: an empty stock isn't counted, rather than 0", () => {
    expect(createInput(draft(), id, today)).toMatchObject({ ok: true, input: { stock: null } });
    expect(createInput(draft({ stock: "0" }), id, today)).toMatchObject({
      ok: true,
      input: { stock: 0 },
    });
  });

  test("SCH-3: each time keeps its own amount, with a decimal comma", () => {
    const checked = createInput(
      draft({ schedules: [schedule({ times: times(["08:00", "1"], ["20:00", "2,5"]) })] }),
      id,
      today,
    );
    expect(checked).toMatchObject({
      ok: true,
      input: {
        schedules: [
          {
            times: [
              { time: "08:00", amount: 1 },
              { time: "20:00", amount: 2.5 },
            ],
          },
        ],
      },
    });
  });

  test.each<[string, Partial<ScheduleDraft>, Partial<ScheduleInput>]>([
    ["SCH-4 every N hours", { kind: "interval", everyHours: "8" }, { everyHours: 8 }],
    ["SCH-10 after the last dose", { kind: "after_last", everyHours: "6" }, { everyHours: 6 }],
    ["SCH-5 every N days", { every: "10" }, { every: 10, unit: "day" }],
    ["SCH-6 every N weeks", { every: "2", unit: "week" }, { every: 2, weekdays: null }],
    [
      "SCH-8 days of the week",
      { unit: "week", weekdays: [5, 1, 3] },
      { unit: "week", weekdays: [1, 3, 5] },
    ],
    ["SCH-7 every N months", { every: "3", unit: "month" }, { every: 3, unit: "month" }],
    ["SCH-7 every year", { unit: "year" }, { every: 1, unit: "year" }],
    [
      "SCH-9 cycles",
      { breaks: true, daysOn: "21", daysOff: "7" },
      { cycle: { onDays: 21, offDays: 7 } },
    ],
    ["SCH-11 as needed", { kind: "as_needed" }, { kind: "as_needed" }],
    [
      "SCH-13 start date and label",
      { startsOn: "2026-12-05", label: "with breakfast" },
      { startsOn: "2026-12-05", label: "with breakfast" },
    ],
  ])("%s", (_name, changes, expected) => {
    const checked = createInput(draft({ schedules: [schedule(changes)] }), id, today);
    expect(checked).toMatchObject({ ok: true, input: { schedules: [expected] } });
  });

  test("interval kinds take their first dose from the first time", () => {
    const checked = createInput(
      draft({ schedules: [schedule({ kind: "interval", times: times(["06:00", "2"]) })] }),
      id,
      today,
    );
    expect(checked).toMatchObject({
      ok: true,
      input: { schedules: [{ kind: "interval", first: { time: "06:00", amount: 2 } }] },
    });
  });

  test("breaks and days of the week only go with the repeat that takes them", () => {
    const checked = createInput(
      draft({
        schedules: [
          schedule({ every: "2", breaks: true, weekdays: [1] }),
          schedule({ id: "s2", unit: "week", breaks: true }),
        ],
      }),
      id,
      today,
    );
    expect(checked).toMatchObject({
      ok: true,
      input: {
        schedules: [
          { weekdays: null, cycle: null },
          { weekdays: null, cycle: null },
        ],
      },
    });
  });

  test("SCH-12: several schedules for one medicine", () => {
    const checked = createInput(
      draft({
        schedules: [
          schedule({}),
          schedule({ id: "s2", unit: "week", weekdays: [7], times: times(["20:00", "1"]) }),
        ],
      }),
      id,
      today,
    );
    expect(checked.ok && checked.input.schedules.map(({ id }) => id)).toEqual(["s1", "s2"]);
  });
});

describe("PPL-2: the last day of someone in another time zone", () => {
  const courseEnd = { lastDay: "2026-12-10", stopAt: "" };

  test.each([
    { timeZone: "America/Sao_Paulo", endsAt: "2026-12-11T03:00:00.000Z" },
    { timeZone: "Europe/Lisbon", endsAt: "2026-12-11T00:00:00.000Z" },
    { timeZone: "Asia/Tokyo", endsAt: "2026-12-10T15:00:00.000Z" },
  ])(
    "ends at midnight in $timeZone and reads back as the same day",
    async ({ timeZone, endsAt }) => {
      const checked = createInput(draft({ courseEnd }), id, today);
      if (!checked.ok) throw new Error("The draft is valid.");
      const added = inputFor(checked.input, { id, isSelf: false, timeZone });
      expect(added).toMatchObject({ personId: id, courseEndsAt: endsAt });
      expect(courseEndDraftOf(added, "en", timeZone).lastDay).toBe("2026-12-10");

      const medicine = await localClient().createMedicine({
        ...checked.input,
        schedules: [{ id, kind: "as_needed", startsOn: today }],
      });
      expect(courseEndInput(courseEnd, medicine, today, "en", timeZone)).toMatchObject({
        input: { courseEndsAt: endsAt },
      });
    },
  );

  test("the account holder's end stays on the phone's clock", () => {
    const checked = createInput(draft({ courseEnd }), id, today);
    if (!checked.ok) throw new Error("The draft is valid.");
    const holder = { id, isSelf: true, timeZone: "Asia/Tokyo" };
    expect(inputFor(checked.input, holder).courseEndsAt).toBe(checked.input.courseEndsAt);
    expect(inputFor(checked.input, undefined)).toEqual(checked.input);
  });
});

describe("a time added to a schedule", () => {
  const at = (...clock: string[]) =>
    clock.map((time, row) => ({ key: `t${row}`, time, amount: "2" }));

  test("starts an hour after the time before it and keeps its dose", () => {
    expect(newDoseTime("new", at("08:00"))).toEqual({ key: "new", time: "09:00", amount: "2" });
  });

  test("wraps past midnight", () => {
    expect(newDoseTime("new", at("23:30")).time).toBe("00:30");
  });

  test("skips an hour another time already uses", () => {
    expect(newDoseTime("new", at("09:00", "08:00")).time).toBe("10:00");
  });
});

describe("what the form refuses before it sends", () => {
  test("a missing name, a bad dose and a bad stock", () => {
    const checked = createInput(
      draft({
        name: "  ",
        stock: "a lot",
        schedules: [schedule({ times: times(["08:00", "0"]) })],
      }),
      id,
      today,
    );
    expect(checked).toEqual({
      ok: false,
      problems: {
        name: { kind: "missingName" },
        stock: { kind: "stock" },
        "schedules.0.times.0.amount": { kind: "dose" },
      },
    });
  });

  test("ADD-5: a dose with no time yet, or a schedule with no times, is marked to add a time", () => {
    const noTime = createInput(
      draft({ schedules: [schedule({ times: [{ key: "t0", time: null, amount: "1" }] })] }),
      id,
      today,
    );
    const noRows = createInput(
      draft({ schedules: [schedule({ kind: "interval", times: [] })] }),
      id,
      today,
    );
    expect(noTime).toEqual({
      ok: false,
      problems: { "schedules.0.times.0.time": { kind: "missingTime", verb: "take" } },
    });
    expect(noRows).toEqual({
      ok: false,
      problems: { "schedules.0.times": { kind: "missingTime", verb: "take" } },
    });
  });

  test("a cream's missing time asks when to use it", () => {
    const checked = createInput(
      draft({ form: "cream", schedules: [schedule({ kind: "interval", times: [] })] }),
      id,
      today,
    );
    expect(checked).toEqual({
      ok: false,
      problems: { "schedules.0.times": { kind: "missingTime", verb: "use" } },
    });
  });

  test("the same time twice in one schedule", () => {
    const checked = createInput(
      draft({ schedules: [schedule({ times: times(["08:00", "1"], ["08:00", "2"]) })] }),
      id,
      today,
    );
    expect(checked).toMatchObject({
      problems: { "schedules.0.times": { kind: "schedule", code: "schedule_times_repeat" } },
    });
  });

  test("a repeat further apart than the server takes, with its own limit", () => {
    const checked = createInput(
      draft({ schedules: [schedule({ every: "53", unit: "week" })] }),
      id,
      today,
    );
    expect(checked).toMatchObject({
      problems: { "schedules.0.every": { kind: "whole", max: 52 } },
    });
    const hours = createInput(
      draft({ schedules: [schedule({ kind: "interval", everyHours: "1.5" })] }),
      id,
      today,
    );
    expect(hours).toMatchObject({
      problems: { "schedules.0.everyHours": { kind: "whole", max: 168 } },
    });
  });

  test("a schedule that starts after the last day, and a last day already gone", () => {
    const starts = createInput(
      draft({
        schedules: [schedule({ startsOn: "2026-12-12" })],
        courseEnd: { lastDay: "2026-12-10", stopAt: "" },
      }),
      id,
      today,
    );
    expect(starts).toMatchObject({
      problems: {
        "schedules.0.startsOn": { kind: "schedule", code: "schedule_starts_after_course_end" },
      },
    });
    const past = createInput(
      draft({ courseEnd: { lastDay: "2026-12-03", stopAt: "" } }),
      id,
      today,
    );
    expect(past).toMatchObject({ problems: { lastDay: { kind: "lastDay" } } });
  });

  test("an amount to stop at counts only with a counted stock, and a hidden one never blocks Save", () => {
    const checked = createInput(draft({ courseEnd: { lastDay: null, stopAt: "0" } }), id, today);
    expect(checked).toMatchObject({ ok: true, input: { stock: null, courseEndsAtStock: null } });
    const counted = createInput(
      draft({ stock: "20", courseEnd: { lastDay: null, stopAt: "0" } }),
      id,
      today,
    );
    expect(counted).toMatchObject({ ok: true, input: { courseEndsAtStock: 0 } });
  });
});

describe("editing a medicine", () => {
  const kinds: ScheduleInput[] = [
    {
      id: "00000000-0000-4000-8000-0000000000b1",
      kind: "times",
      startsOn: "2026-11-02",
      times: [
        { time: "20:00", amount: 0.5 },
        { time: "08:00", amount: 1 },
      ],
      every: 1,
      unit: "day",
      cycle: { onDays: 21, offDays: 7 },
    },
    {
      id: "00000000-0000-4000-8000-0000000000b2",
      kind: "times",
      startsOn: "2026-11-02",
      label: "with dinner",
      times: [{ time: "21:00", amount: 1 }],
      every: 2,
      unit: "week",
    },
    {
      id: "00000000-0000-4000-8000-0000000000b3",
      kind: "times",
      startsOn: "2026-11-30",
      times: [{ time: "09:00", amount: 1 }],
      every: 1,
      unit: "week",
      weekdays: [1, 3, 5],
    },
    {
      id: "00000000-0000-4000-8000-0000000000b4",
      kind: "times",
      startsOn: "2026-01-31",
      times: [{ time: "09:00", amount: 1 }],
      every: 1,
      unit: "month",
    },
    {
      id: "00000000-0000-4000-8000-0000000000b5",
      kind: "interval",
      startsOn: "2026-11-02",
      everyHours: 8,
      first: { time: "06:00", amount: 5 },
    },
    {
      id: "00000000-0000-4000-8000-0000000000b6",
      kind: "after_last",
      startsOn: "2026-11-02",
      everyHours: 6,
      first: { time: "09:10", amount: 1 },
    },
    { id: "00000000-0000-4000-8000-0000000000b7", kind: "as_needed", startsOn: "2026-11-02" },
  ];

  test("ADD-10: a rename leaves every kind of schedule as it was, so none restarts", async () => {
    const client = localClient();
    const made = await client.createMedicine({
      id,
      name: "Losartana",
      form: "liquid",
      strength: "50 mg",
      schedules: kinds,
    });
    for (const locale of ["en", "pt-BR"]) {
      const edited = { ...medicineDraftOf(made, locale), name: "Losartana Potássica" };
      const checked = updateInput(edited, made, made.version);
      expect(checked.ok).toBe(true);
      if (!checked.ok) return;
      const sent = checked.input.schedules?.map(({ id, kind, startsOn }) => ({
        id,
        kind,
        startsOn,
      }));
      expect(sent).toEqual(kinds.map(({ id, kind, startsOn }) => ({ id, kind, startsOn })));
      const updated = await client.updateMedicine(made.id, checked.input);
      expect(updated.schedules).toEqual(made.schedules);
      expect(updated.name).toBe("Losartana Potássica");
      Object.assign(made, updated);
    }
  });

  test("an emptied strength or label clears it", async () => {
    const client = localClient();
    const made = await client.createMedicine({
      id,
      name: "Losartana",
      form: "pill",
      strength: "50 mg",
      schedules: [{ ...kinds[1], startsOn: today } as ScheduleInput],
    });
    const before = medicineDraftOf(made, "en");
    const checked = updateInput(
      {
        ...before,
        strength: "",
        schedules: before.schedules.map((entry) => ({ ...entry, label: " " })),
      },
      made,
      made.version,
    );
    expect(checked).toMatchObject({
      ok: true,
      input: { strength: null, schedules: [{ label: null }] },
    });
  });

  test("the treatment limit reads back as the last day and the amount", async () => {
    const client = localClient();
    const made = await client.createMedicine({
      id,
      name: "Amoxicilina",
      form: "capsule",
      stock: 21,
      courseEndsAtStock: 0,
      courseEndsAt: new Date(2026, 11, 11).toISOString(),
      schedules: [
        { id: "00000000-0000-4000-8000-0000000000c1", kind: "as_needed", startsOn: today },
      ],
    });
    const end = courseEndDraftOf(made, "en");
    expect(end).toEqual({ lastDay: "2026-12-10", stopAt: "0" });
    expect(courseEndInput(end, made, today, "en")).toEqual({
      ok: true,
      input: { courseEndsAt: made.courseEndsAt, courseEndsAtStock: 0 },
    });
    expect(courseEndInput({ lastDay: null, stopAt: "" }, made, today, "en")).toEqual({
      ok: true,
      input: { courseEndsAt: null, courseEndsAtStock: null },
    });
  });
});

describe("a medicine kept on the phone before it is made", () => {
  test("reads back into the same form, so the first run picks up where it was left", () => {
    const filled = draft({
      stock: "30",
      schedules: [
        schedule({
          unit: "week",
          weekdays: [1, 3, 5],
          times: times(["08:00", "1"], ["20:00", "0.5"]),
        }),
      ],
    });
    const kept = createInput(filled, id, today);
    if (!kept.ok) throw new Error("The filled form should check");
    const again = createInput(newMedicineDraftOf(kept.input, "en"), id, today);
    expect(again).toEqual(kept);
  });
});

describe("how often, as the first run asks it", () => {
  test("a cycle or a monthly repeat is none of the four, and stays in Add medicine", () => {
    expect(repetitionOf(schedule({ breaks: true }))).toBeNull();
    expect(repetitionOf(schedule({ unit: "month" }))).toBeNull();
    expect(repetitionOf(schedule({ every: "2" }))).toBeNull();
  });
});
