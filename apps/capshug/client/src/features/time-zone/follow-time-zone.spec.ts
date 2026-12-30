import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { dayKey } from "../doses/keys.ts";
import { historiesKey } from "../history/keys.ts";
import { medicinesKey } from "../medicines/keys.ts";
import { reportsKey } from "../reports/keys.ts";
import { followTimeZoneMutationOptions } from "./follow-time-zone.ts";
import { daily, saoPaulo, testCapshug } from "../../testing.ts";

const lisbon = "Europe/Lisbon";

async function travelling() {
  const phone = { timeZone: saoPaulo };
  const client = await testCapshug({
    timeZone: () => phone.timeZone,
  });
  await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    schedules: [daily(client.newId(), ["08:00", "20:00"], "2026-12-03")],
  });
  phone.timeZone = lisbon;
  return { client, queryClient: new QueryClient() };
}

function send<Data, Variables, Context>(
  queryClient: QueryClient,
  options: MutationOptions<Data, Error, Variables, Context>,
  variables: Variables,
) {
  return queryClient.getMutationCache().build(queryClient, options).execute(variables);
}

test("following the zone refreshes Today, medicines, history and reports", async () => {
  const { client, queryClient } = await travelling();
  const shown = [
    dayKey("2026-12-04"),
    medicinesKey,
    [...historiesKey, "2026-12-04"],
    [...reportsKey, "week", null],
  ];
  for (const queryKey of shown) queryClient.setQueryData(queryKey, { shown: true });

  await send(queryClient, followTimeZoneMutationOptions(client), { timeZone: lisbon });

  expect(shown.map((queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated)).toEqual([
    true,
    true,
    true,
    true,
  ]);
});

test("a failed follow changes nothing and refreshes nothing, and the next follow moves the zone", async () => {
  const { client, queryClient } = await travelling();
  queryClient.setQueryData(dayKey("2026-12-04"), { shown: true });
  client.failNext("followTimeZone", new Error("The connection dropped."));

  await expect(
    send(queryClient, followTimeZoneMutationOptions(client), { timeZone: lisbon }),
  ).rejects.toThrow("The connection dropped.");

  expect((await client.day("2026-12-04")).timeZone).toBe(saoPaulo);
  expect(queryClient.getQueryState(dayKey("2026-12-04"))?.isInvalidated).toBe(false);
  await send(queryClient, followTimeZoneMutationOptions(client), { timeZone: lisbon });
  expect((await client.day("2026-12-04")).timeZone).toBe(lisbon);
});
