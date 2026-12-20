import { inListOrder } from "@capshug/contracts";
import { expect, test } from "vitest";
import {
  reviseSchedules,
  ruleOf,
  type Medicine,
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
