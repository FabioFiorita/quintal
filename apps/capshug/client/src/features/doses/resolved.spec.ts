import type { Dose, Medicines, Today } from "@capshug/contracts";
import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { medicinesKey } from "../medicines/keys.ts";
import { dayKey } from "./keys.ts";
import { resolveCachedDoses, undoCachedDoses } from "./resolved.ts";

const losartana = "00000000-0000-4000-8000-000000000001";
const takenAt = "2026-12-04T11:05:00.000Z";

function dose(id: string, localDue: string, dueAt: string, medicineId = losartana): Dose {
  return {
    id,
    medicineId,
    scheduleId: "00000000-0000-4000-8000-000000000002",
    label: null,
    localDue,
    dueAt,
    amount: 1,
    status: "late",
    missedAt: "2100-12-05T11:00:00.000Z",
    takenAt: null,
    timing: null,
    snoozedUntil: null,
    source: "schedule",
    version: 1,
  };
}

function showing(groups: Today["groups"]) {
  const queryClient = new QueryClient();
  const day: Today = {
    remindersStopOn: null,
    remindersStopAt: null,
    remindersStopReason: null,
    date: "2026-12-04",
    timeZone: "America/Sao_Paulo",
    groups,
    missed: [],
    done: [],
    left: groups.length,
  };
  queryClient.setQueryData(dayKey(day.date), day);
  return queryClient;
}

const dayIn = (queryClient: QueryClient) => queryClient.getQueryData<Today>(dayKey("2026-12-04"));

test("a late dose carried over from yesterday leaves today's list without joining today's done", async () => {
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
  morning.snoozedUntil = "2026-12-04T11:10:00.000Z";
  const queryClient = showing([
    { dueAt: yesterday.dueAt, time: "22:00", doses: [yesterday] },
    { dueAt: morning.dueAt, time: "08:00", doses: [morning] },
  ]);

  await resolveCachedDoses(queryClient, [yesterday.id, morning.id], { status: "taken", takenAt });

  expect(dayIn(queryClient)).toMatchObject({
    groups: [],
    left: 0,
    done: [{ id: morning.id, status: "taken", takenAt, snoozedUntil: null }],
  });
});

test("doses at the same time stay in the order of their names when taken and undone, as the server lists them", async () => {
  const vitaminD = "00000000-0000-4000-8000-000000000009";
  const at = ["2026-12-04T08:00", "2026-12-04T11:00:00.000Z"] as const;
  const second = dose("00000000-0000-4000-8000-000000000005", ...at, vitaminD);
  const first = dose("00000000-0000-4000-8000-000000000006", ...at);
  const names = ({ medicineId }: Dose) => (medicineId === vitaminD ? "Vitamin D" : "losartana");
  const queryClient = showing([{ dueAt: first.dueAt, time: "08:00", doses: [first, second] }]);
  queryClient.setQueryData(medicinesKey, [
    { id: vitaminD, name: names(second), stock: null },
    { id: losartana, name: names(first), stock: null },
  ] as unknown as Medicines);

  await resolveCachedDoses(queryClient, [second.id], { status: "taken", takenAt });
  await resolveCachedDoses(queryClient, [first.id], { status: "taken", takenAt });
  expect(dayIn(queryClient)?.done.map(names)).toEqual(["losartana", "Vitamin D"]);

  await undoCachedDoses(queryClient, [second.id], undefined, undefined);
  await undoCachedDoses(queryClient, [first.id], undefined, undefined);
  expect(dayIn(queryClient)?.groups.map(({ doses }) => doses.map(names))).toEqual([
    ["losartana", "Vitamin D"],
  ]);
});
