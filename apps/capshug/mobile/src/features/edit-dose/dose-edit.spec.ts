import type { Dose } from "@capshug/contracts";
import { expect, test } from "vitest";
import { doseEdit, draftOf, statusChoices } from "./dose-edit.ts";

const taken: Dose = {
  id: "00000000-0000-4000-8000-0000000000d1",
  medicineId: "00000000-0000-4000-8000-0000000000a1",
  scheduleId: "00000000-0000-4000-8000-0000000000b1",
  label: null,
  localDue: "2026-12-04T08:00",
  dueAt: "2026-12-04T11:00:00.000Z",
  amount: 1,
  status: "taken",
  missedAt: "2026-12-04T15:00:00.000Z",
  takenAt: "2026-12-04T11:00:00.000Z",
  timing: "on_time",
  snoozedUntil: null,
  source: "schedule",
  version: 3,
};

test("changing only the day a dose was taken is saved", () => {
  expect(doseEdit(taken, { ...draftOf(taken), date: "2026-12-05", amount: 1 })).toEqual({
    version: 3,
    takenAt: "2026-12-05T11:00:00.000Z",
  });
});

test("a dose can be marked missed only once its missed time has passed", () => {
  expect(statusChoices(taken, "2026-12-04T14:59:00.000Z")).toEqual(["taken", "skipped"]);
  expect(statusChoices(taken, "2026-12-04T15:00:00.000Z")).toContain("missed");
});
