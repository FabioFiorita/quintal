import { createLocalCapshugClient } from "@capshug/client/local";
import { afterEach, expect, test, vi } from "vitest";
import { addSampleMedicines } from "./development-medicines.ts";

afterEach(() => {
  vi.useRealTimers();
});

test("the Losartana sample is 24 left from a box of 30, so its pack draws bubbles", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const today = new Date(2026, 11, 12, 13, 0);
  vi.setSystemTime(today);
  const clock = { hoursBack: 0 };
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => new Date(today.getTime() - clock.hoursBack * 3_600_000).toISOString(),
  });
  await addSampleMedicines(client, clock);
  clock.hoursBack = 0;

  const losartana = (await client.listMedicines()).find(({ name }) => name === "Losartana");
  expect(losartana).toMatchObject({ stock: 24, boxSize: 30 });
});
