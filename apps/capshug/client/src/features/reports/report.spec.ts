import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { daily, saoPaulo, start } from "../medicines/adapters/testing.ts";
import { recordStockMutationOptions } from "../medicines/record-stock.ts";
import { reportKey } from "./keys.ts";
import { reportQueryOptions } from "./report.ts";

test("taking a dose or adding a refill refreshes every cached report", async () => {
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => start,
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
    schedules: [daily(client.newId(), ["08:00"])],
  });
  const week = { period: "week" } as const;
  const own = { period: "month", medicineId: made.id } as const;
  const invalidated = () =>
    [week, own].map((query) => queryClient.getQueryState(reportKey(query))?.isInvalidated);
  await queryClient.fetchQuery(reportQueryOptions(client, week));
  await queryClient.fetchQuery(reportQueryOptions(client, own));
  const [dose] = (await client.day("2026-12-04")).groups.flatMap(({ doses }) => doses);
  await run(takeDosesMutationOptions(client), {
    doses: [{ id: dose!.id, version: dose!.version }],
    takenAt: start,
  });
  expect(invalidated()).toEqual([true, true]);
  expect((await queryClient.fetchQuery(reportQueryOptions(client, week))).outcomes.onTime).toBe(1);
  await queryClient.fetchQuery(reportQueryOptions(client, own));
  expect(invalidated()).toEqual([false, false]);
  await run(recordStockMutationOptions(client), {
    medicineId: made.id,
    movement: {
      id: client.newId(),
      kind: "refill",
      quantity: 30,
      priceCents: 2000,
      currency: "BRL",
    },
  });
  expect(invalidated()).toEqual([true, true]);
});
