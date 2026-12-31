import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect } from "vitest";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { editRefillMutationOptions } from "../history/edit-refill.ts";
import { medicineActivityKey } from "../../keys.ts";
import { medicineActivityQueryOptions } from "./medicine-activity.ts";
import { capshugTest as test, daily } from "../../testing.ts";

test("taking a dose or editing a refill refreshes the medicine's cached activity", async ({
  client,
  clock,
}) => {
  const queryClient = new QueryClient();
  const run = <Data, Variables, Context>(
    options: MutationOptions<Data, Error, Variables, Context>,
    variables: Variables,
  ) => queryClient.getMutationCache().build(queryClient, options).execute(variables);
  const made = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 30,
    schedules: [daily(client.newId(), ["08:00"])],
  });
  const refillId = client.newId();
  await client.recordStock(made.id, { id: refillId, kind: "refill", quantity: 30 });
  const activity = () => queryClient.query(medicineActivityQueryOptions(client, made.id));
  const invalidated = () => queryClient.getQueryState(medicineActivityKey(made.id))?.isInvalidated;
  expect(await activity()).toMatchObject({ doses: [], refills: [{ quantity: 30 }] });

  clock.now = "2026-12-04T11:05:00.000Z";
  const [morning] = (await client.history("2026-12-04")).doses;
  await run(takeDosesMutationOptions(client), {
    doses: [{ id: morning!.id, version: morning!.version }],
    takenAt: clock.now,
  });
  expect(invalidated()).toBe(true);
  expect((await activity()).doses).toMatchObject([{ id: morning!.id, status: "taken" }]);

  await run(editRefillMutationOptions(client), { refillId, changes: { quantity: 20 } });
  expect(invalidated()).toBe(true);
  expect((await activity()).refills).toMatchObject([{ id: refillId, quantity: 20 }]);
});

test("MPG-1: a medicine's ended pauses come newest first, without the one in force", async ({
  client,
  clock,
  medicine,
}) => {
  const made = await client.createMedicine(medicine());
  const pauses = async () => (await client.medicineActivity(made.id)).pauses;
  const first = { startsAt: "2026-12-05T10:00:00.000Z", endsAt: "2026-12-06T10:00:00.000Z" };
  const second = { startsAt: "2026-12-08T10:00:00.000Z", endsAt: "2026-12-09T03:00:00.000Z" };
  clock.now = first.startsAt;
  await client.pauseMedicine(made.id, { until: null });
  expect(await pauses()).toEqual([]);
  clock.now = first.endsAt;
  await client.resumeMedicine(made.id);
  clock.now = second.startsAt;
  await client.pauseMedicine(made.id, { until: second.endsAt });
  expect(await pauses()).toEqual([first]);
  clock.now = "2026-12-10T10:00:00.000Z";
  expect(await pauses()).toEqual([second, first]);
  await client.pauseMedicine(made.id, { until: null });
  expect(await pauses()).toEqual([second, first]);
});
