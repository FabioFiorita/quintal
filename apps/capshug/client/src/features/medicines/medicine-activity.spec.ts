import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { editRefillMutationOptions } from "../history/edit-refill.ts";
import { createLocalCapshugClient } from "./adapters/local.ts";
import { daily, saoPaulo } from "./adapters/testing.ts";
import { medicineActivityKey } from "./keys.ts";
import { medicineActivityQueryOptions } from "./medicine-activity.ts";

const clock = { now: "2026-12-04T10:00:00.000Z" };

test("taking a dose or editing a refill refreshes the medicine's cached activity", async () => {
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => clock.now,
    timeZone: () => saoPaulo,
  });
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
  const activity = () => queryClient.fetchQuery(medicineActivityQueryOptions(client, made.id));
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
