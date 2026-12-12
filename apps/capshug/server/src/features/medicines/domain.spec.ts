import { inListOrder } from "@capshug/contracts";
import { expect, test } from "vitest";
import {
  adjustment,
  isFinished,
  pauseInForce,
  reviseSchedules,
  ruleOf,
  type Medicine,
  type MedicineState,
  type ScheduleInput,
  type ScheduleRevision,
} from "./domain.ts";

const at = "2026-12-04T13:00:00.000Z";

function times(id: string, time: string, label: string | null = null): ScheduleInput {
  return {
    id,
    kind: "times",
    startsOn: "2026-12-01",
    times: [{ time, amount: 1 }],
    every: 1,
    unit: "day",
    label,
  };
}

function current(input: ScheduleInput, revisionId: string): ScheduleRevision {
  return {
    id: revisionId,
    seriesId: input.id,
    rule: ruleOf(input),
    label: input.label ?? null,
    effectiveFrom: "2026-12-01T00:00:00.000Z",
    effectiveUntil: null,
  };
}

const ids = () => {
  let next = 0;
  return () => `new-${(next += 1)}`;
};

test("a changed time closes the current revision and starts one from the edit", () => {
  const changes = reviseSchedules(
    [current(times("a", "08:00"), "r1")],
    [times("a", "09:00")],
    at,
    ids(),
  );
  expect(changes).toEqual({
    ended: ["r1"],
    relabeled: [],
    started: [
      {
        id: "new-1",
        seriesId: "a",
        rule: ruleOf(times("a", "09:00")),
        label: null,
        effectiveFrom: at,
        effectiveUntil: null,
      },
    ],
  });
});

test("a changed amount or repeat also starts a revision", () => {
  const base = times("a", "08:00");
  const doubled = { ...base, times: [{ time: "08:00", amount: 2 }] } as ScheduleInput;
  const weekly = { ...base, unit: "week" } as ScheduleInput;
  for (const wanted of [doubled, weekly]) {
    expect(reviseSchedules([current(base, "r1")], [wanted], at, ids()).ended).toEqual(["r1"]);
  }
});

test("the same times in another order, or a new label, keep the revision", () => {
  const sent = {
    ...times("a", "08:00"),
    times: [
      { time: "20:00", amount: 1 },
      { time: "08:00", amount: 1 },
    ],
  } as ScheduleInput;
  const reordered = {
    ...sent,
    times: [...(sent as { times: { time: string; amount: number }[] }).times].reverse(),
    label: "with food",
  } as ScheduleInput;
  expect(reviseSchedules([current(sent, "r1")], [reordered], at, ids())).toEqual({
    ended: [],
    relabeled: [{ id: "r1", label: "with food" }],
    started: [],
  });
});

test("a schedule left out ends, and a new id starts a new schedule", () => {
  const changes = reviseSchedules(
    [current(times("a", "08:00"), "r1")],
    [times("b", "08:00")],
    at,
    ids(),
  );
  expect(changes.ended).toEqual(["r1"]);
  expect(changes.started.map(({ seriesId }) => seriesId)).toEqual(["b"]);
});

test("a correction records the difference from the counted stock, or from 0 when not counting", () => {
  expect(adjustment(15, 12)).toBe(-3);
  expect(adjustment(null, 12)).toBe(12);
  expect(adjustment(0, 0)).toBe(0);
});

test("a pause is in force from its start until its end", () => {
  const pause = { id: "p", startsAt: "2026-12-04T10:00:00Z", endsAt: "2026-12-05T10:00:00Z" };
  expect(pauseInForce(pause, "2026-12-04T09:00:00Z")).toBeNull();
  expect(pauseInForce(pause, "2026-12-04T12:00:00Z")).toBe(pause);
  expect(pauseInForce(pause, "2026-12-05T10:00:00Z")).toBeNull();
  expect(pauseInForce({ ...pause, endsAt: null }, "2030-01-01T00:00:00Z")).not.toBeNull();
});

function state(medicine: Partial<MedicineState["medicine"]>, stockTotal = 0): MedicineState {
  return {
    medicine: {
      id: "m",
      personId: "p",
      name: "M",
      activeIngredient: null,
      strength: null,
      form: "pill",
      unit: "count",
      color: "blue",
      notes: "",
      status: "active",
      alert: "notification",
      lowStockDays: 7,
      countsStock: false,
      boxSize: null,
      courseEndsAt: null,
      courseEndsAtStock: null,
      catalogCode: null,
      createdVia: "manual",
      version: 1,
      createdAt: at,
      updatedAt: at,
      ...medicine,
    },
    timeZone: "America/Sao_Paulo",
    schedules: [],
    stockTotal,
    stockMarks: [],
    latestPause: null,
    doses: [],
    rules: {},
    anchors: {},
  };
}

test("a medicine is finished once its end passes or its stock reaches the end amount", () => {
  expect(isFinished(state({ courseEndsAt: "2026-12-04T12:00:00.000Z" }), at)).toBe(true);
  expect(isFinished(state({ courseEndsAt: "2026-12-04T14:00:00.000Z" }), at)).toBe(false);
  expect(isFinished(state({ countsStock: true, courseEndsAtStock: 0 }, 2), at)).toBe(false);
  expect(isFinished(state({ countsStock: true, courseEndsAtStock: 0 }, 0), at)).toBe(true);
  expect(isFinished(state({ countsStock: false, courseEndsAtStock: 0 }), at)).toBe(false);
});

test("MED-5: the list puts due medicines by time, then as-needed, paused, finished and archived", () => {
  const row = (name: string, overrides: Partial<Medicine>) =>
    ({
      id: name,
      name,
      status: "active",
      finished: false,
      nextDoseAt: null,
      ...overrides,
    }) as Medicine;
  const ordered = inListOrder([
    row("archived", { status: "archived" }),
    row("b finished", { finished: true }),
    row("a paused", { status: "paused" }),
    row("z as needed", {}),
    row("eight", { nextDoseAt: "2026-12-04T11:00:00.000Z" }),
    row("Seven", { nextDoseAt: "2026-12-04T10:00:00.000Z" }),
    row("another as needed", {}),
  ]);
  expect(ordered.map(({ name }) => name)).toEqual([
    "Seven",
    "eight",
    "another as needed",
    "z as needed",
    "a paused",
    "b finished",
    "archived",
  ]);
});
