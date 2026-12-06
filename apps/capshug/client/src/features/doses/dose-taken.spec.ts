import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { deleteDosesMutationOptions } from "../history/delete-doses.ts";
import { editDoseMutationOptions } from "../history/edit-dose.ts";
import { editRefillMutationOptions } from "../history/edit-refill.ts";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { isDoseTaken, takenDoseTimings } from "./dose-taken.ts";
import { skipDosesMutationOptions } from "./skip-doses.ts";
import { snoozeDosesMutationOptions } from "./snooze-doses.ts";
import { takeAsNeededMutationOptions } from "./take-as-needed.ts";
import { takeDosesMutationOptions } from "./take-doses.ts";
import { undoDosesMutationOptions } from "./undo-doses.ts";

const client = createLocalCapshugClient({ newId: randomUUID });

test("taking scheduled doses, Took all and an as-needed dose record a dose taken", () => {
  const taken = [takeDosesMutationOptions, takeAsNeededMutationOptions].map((options) =>
    isDoseTaken(options(client).mutationKey),
  );
  expect(taken).toEqual([true, true]);
});

test("skipping, snoozing, undoing, editing and deleting don't", () => {
  const other = [
    skipDosesMutationOptions,
    snoozeDosesMutationOptions,
    undoDosesMutationOptions,
    editDoseMutationOptions,
    deleteDosesMutationOptions,
    editRefillMutationOptions,
  ].map((options) => isDoseTaken(options(client).mutationKey));
  expect(other).toEqual([false, false, false, false, false, false]);
  expect(isDoseTaken(undefined)).toBe(false);
});

test("only doses taken on a schedule give their timing; as-needed doses and other changes give none", async () => {
  const medicine = await client.createMedicine({
    id: randomUUID(),
    name: "Dipirona",
    form: "pill",
    stock: 10,
    schedules: [{ id: randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
  const asNeeded = await client.takeAsNeeded(medicine.id, {
    id: randomUUID(),
    amount: 1,
    takenAt: "2026-12-04T11:00:00.000Z",
  });
  const take = takeDosesMutationOptions(client).mutationKey;
  const saved = (timing: string | null) => ({
    doses: [{ timing }, { timing: "late" }],
    medicines: [],
  });

  expect(takenDoseTimings(takeAsNeededMutationOptions(client).mutationKey, asNeeded)).toEqual([]);
  expect(takenDoseTimings(take, saved("early"))).toEqual(["early", "late"]);
  expect(takenDoseTimings(skipDosesMutationOptions(client).mutationKey, saved("on_time"))).toEqual(
    [],
  );
});
