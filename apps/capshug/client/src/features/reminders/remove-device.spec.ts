import type { Device } from "@capshug/contracts";
import { QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { createLocalCapshugClient } from "../medicines/adapters/local.ts";
import { devicesKey } from "./keys.ts";
import { removeDeviceMutationOptions } from "./remove-device.ts";

const device = (id: string): Device => ({
  id,
  platform: "ios",
  language: "en",
  criticalAlertsEnabled: false,
  reminderVerbs: ["take"],
  disabledAt: null,
  createdAt: "2026-12-19T10:00:00.000Z",
  updatedAt: "2026-12-19T10:00:00.000Z",
});

test("a removed device leaves at once and comes back when the server refuses", async () => {
  const client = createLocalCapshugClient({ newId: () => crypto.randomUUID() });
  const queryClient = new QueryClient();
  const [phone, tablet] = [device(client.newId()), device(client.newId())];
  queryClient.setQueryData(devicesKey, [phone, tablet]);
  const refusal = Promise.withResolvers<never>();
  vi.spyOn(client, "removeDevice").mockImplementationOnce(() => refusal.promise);
  const removing = queryClient
    .getMutationCache()
    .build(queryClient, removeDeviceMutationOptions(client))
    .execute(phone.id);
  await vi.waitFor(() => expect(queryClient.getQueryData(devicesKey)).toEqual([tablet]));
  refusal.reject(new Error("The connection dropped."));
  await expect(removing).rejects.toThrow("The connection dropped.");
  expect(queryClient.getQueryData(devicesKey)).toEqual([phone, tablet]);
});
