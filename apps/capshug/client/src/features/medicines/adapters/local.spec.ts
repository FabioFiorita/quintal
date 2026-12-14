import { expect, test } from "vitest";
import { testCapshugAchievements } from "../../achievements/adapters/testing.ts";
import { testCapshugDoses } from "../../doses/adapters/testing.ts";
import { testCapshugDrafts } from "../../drafts/adapters/testing.ts";
import { testCapshugHistory } from "../../history/adapters/testing.ts";
import { testCapshugReminders } from "../../reminders/adapters/testing.ts";
import { testCapshugReports } from "../../reports/adapters/testing.ts";
import { testCapshugTimeZone } from "../../time-zone/adapters/testing.ts";
import { createLocalCapshugClient, type LocalCapshugClient } from "./local.ts";
import { asNeeded, testCapshugCatalog, testCapshugMedicines } from "./testing.ts";

const newId = () => crypto.randomUUID();

testCapshugMedicines("in-memory client", createLocalCapshugClient);
testCapshugDoses("in-memory client", createLocalCapshugClient);
testCapshugHistory("in-memory client", createLocalCapshugClient);
testCapshugDrafts("in-memory client", async (sources) => {
  const client = createLocalCapshugClient(sources);
  return { client, ai: client.ai };
});
testCapshugReports(
  "in-memory client",
  createLocalCapshugClient,
  (client, sentences) => (client as LocalCapshugClient).chapterModel.answer({ sentences }),
  async (client) => {
    await (client as LocalCapshugClient).summarizeMonth("2026-11");
  },
);
testCapshugAchievements("in-memory client", createLocalCapshugClient);
testCapshugReminders("in-memory client", createLocalCapshugClient);
testCapshugTimeZone("in-memory client", createLocalCapshugClient);
testCapshugCatalog("in-memory client", async (catalog) =>
  createLocalCapshugClient({ newId, catalog }),
);

test("a held call has no effect until released", async () => {
  const client = createLocalCapshugClient({ newId });
  const release = client.holdNext("createMedicine");
  const creation = client.createMedicine({
    id: client.newId(),
    name: "Dipirona",
    form: "pill",
    schedules: [asNeeded(client.newId())],
  });
  expect(await client.listMedicines()).toEqual([]);
  release();
  const created = await creation;
  expect(await client.listMedicines()).toEqual([created]);
});

test("fails exactly the next call to the selected operation", async () => {
  const client = createLocalCapshugClient({ newId });
  const error = new Error("Medicines unavailable");
  client.failNext("listMedicines", error);
  await expect(client.listMedicines()).rejects.toBe(error);
  expect(await client.listMedicines()).toEqual([]);
});
