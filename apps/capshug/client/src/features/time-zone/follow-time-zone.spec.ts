import { QueryClient, type MutationOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { dayKey } from "../doses/keys.ts";
import { historiesKey } from "../history/keys.ts";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { daily, saoPaulo } from "../medicines/adapters/testing.ts";
import { medicinesKey } from "../medicines/keys.ts";
import { reportsKey } from "../reports/keys.ts";
import { followTimeZoneMutationOptions, phoneTimeZoneToFollow } from "./follow-time-zone.ts";

const lisbon = "Europe/Lisbon";

async function travelling() {
  const phone = { timeZone: saoPaulo };
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => "2026-12-04T10:00:00.000Z",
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

test("SCH-15: a day held in another zone than the phone's asks to follow the phone's zone", async () => {
  const { client } = await travelling();
  const day = await client.day("2026-12-04");
  expect(phoneTimeZoneToFollow(client, day)).toBe(lisbon);
  await client.followTimeZone({ timeZone: lisbon });
  expect(phoneTimeZoneToFollow(client, await client.day("2026-12-04"))).toBeNull();
  expect(phoneTimeZoneToFollow(client, { timeZone: null })).toBeNull();
});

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
