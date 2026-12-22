import type { Dose, Today } from "@capshug/contracts";
import { expect, test } from "vitest";
import { withDosesResolved } from "./resolved.ts";

function dose(id: string, localDue: string, dueAt: string): Dose {
  return {
    id,
    medicineId: "00000000-0000-4000-8000-000000000001",
    scheduleId: "00000000-0000-4000-8000-000000000002",
    label: null,
    localDue,
    dueAt,
    amount: 1,
    status: "late",
    missedAt: "2026-12-05T11:00:00.000Z",
    takenAt: null,
    timing: null,
    snoozedUntil: null,
    source: "schedule",
    version: 1,
  };
}

test("a late dose carried over from yesterday leaves today's list without joining today's done", () => {
  const yesterday = dose(
    "00000000-0000-4000-8000-000000000003",
    "2026-12-03T22:00",
    "2026-12-04T01:00:00.000Z",
  );
  const morning = dose(
    "00000000-0000-4000-8000-000000000004",
    "2026-12-04T08:00",
    "2026-12-04T11:00:00.000Z",
  );
  const day: Today = {
    remindersStopOn: null,
    remindersStopAt: null,
    remindersStopReason: null,
    date: "2026-12-04",
    timeZone: "America/Sao_Paulo",
    groups: [
      { dueAt: yesterday.dueAt, time: "22:00", doses: [yesterday] },
      { dueAt: morning.dueAt, time: "08:00", doses: [morning] },
    ],
    missed: [],
    done: [],
    left: 2,
  };
  const takenAt = "2026-12-04T11:05:00.000Z";

  morning.snoozedUntil = "2026-12-04T11:10:00.000Z";
  const resolved = withDosesResolved(day, [yesterday.id, morning.id], { status: "taken", takenAt });

  expect(resolved.groups).toEqual([]);
  expect(resolved.left).toBe(0);
  expect(resolved.done).toMatchObject([
    { id: morning.id, status: "taken", takenAt, snoozedUntil: null },
  ]);
});

test("a dose of someone whose date differs from the phone's joins today's done", () => {
  const night = dose(
    "00000000-0000-4000-8000-000000000005",
    "2026-12-04T22:00",
    "2026-12-05T01:00:00.000Z",
  );
  const day: Today = {
    remindersStopOn: null,
    remindersStopAt: null,
    remindersStopReason: null,
    date: "2026-12-05",
    timeZone: "Europe/Lisbon",
    groups: [{ dueAt: night.dueAt, time: "22:00", doses: [night] }],
    missed: [],
    done: [],
    left: 1,
  };
  const takenAt = "2026-12-05T01:05:00.000Z";
  const resolved = withDosesResolved(day, [night.id], { status: "taken", takenAt });
  expect(resolved.done.map(({ id }) => id)).toEqual([night.id]);
});
