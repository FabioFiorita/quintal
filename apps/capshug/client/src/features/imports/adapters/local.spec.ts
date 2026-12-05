import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { achievementsQueryOptions } from "../../achievements/achievements.ts";
import { createLocalCapshugClient } from "../../medicines/adapters/local.ts";
import { medicinesQueryOptions } from "../../medicines/medicines.ts";
import { importLegacyDataMutationOptions } from "../import-legacy-data.ts";
import { legacyImportReceiptQueryOptions } from "../legacy-import-receipt.ts";
import { legacySeed, testLegacyImport } from "./testing.ts";

testLegacyImport("in-memory legacy import", async (sources) => {
  const client = createLocalCapshugClient({ ...sources, subscribed: false });
  return { client, subscribe: client.subscribe };
});

test("importing refreshes the cached receipt, medicines and badges", async () => {
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => "2026-12-04T22:00:00.000Z",
    subscribed: false,
  });
  const queryClient = new QueryClient();
  const receipt = legacyImportReceiptQueryOptions(client);
  const medicines = medicinesQueryOptions(client);
  const achievements = achievementsQueryOptions(client);
  const watching = [
    new QueryObserver(queryClient, receipt).subscribe(() => {}),
    new QueryObserver(queryClient, medicines).subscribe(() => {}),
    new QueryObserver(queryClient, achievements).subscribe(() => {}),
  ];
  await vi.waitFor(() => {
    expect(queryClient.getQueryState(receipt.queryKey)?.status).toBe("success");
    expect(queryClient.getQueryData(medicines.queryKey)).toEqual([]);
    expect(queryClient.getQueryData(achievements.queryKey)).toMatchObject({ earned: [] });
  });

  await queryClient
    .getMutationCache()
    .build(queryClient, importLegacyDataMutationOptions(client))
    .execute(legacySeed);

  expect(queryClient.getQueryData(receipt.queryKey)).toMatchObject({ medicinesCount: 2 });
  expect(queryClient.getQueryData(medicines.queryKey)).toHaveLength(2);
  expect(queryClient.getQueryData(achievements.queryKey)).toMatchObject({
    earned: [{ badge: "takenTotal10" }],
  });
  for (const stop of watching) stop();
  queryClient.clear();
});
