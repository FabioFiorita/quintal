import { aiAllowed } from "@quintal/ai/client/testing";
import { expect, test as base } from "vitest";
import type { CapshugClient } from "../../client.ts";
import { rejectsWith } from "../account/adapters/testing.ts";
import { legacySeed } from "./adapters/testing.ts";
import { asNeeded, testCapshug } from "../../testing.ts";

const test = base.extend("client", () =>
  testCapshug({ now: () => "2026-12-04T22:00:00.000Z", subscribed: false }),
);

function addMedicine(client: CapshugClient, stock: number | null = null) {
  return client.createMedicine({
    id: client.newId(),
    name: "Vitamina D",
    stock,
    form: "pill",
    schedules: [asNeeded(client.newId())],
  });
}

test("an import with no medicines leaves the subscription requirement in place", async ({
  client,
}) => {
  await client.importLegacyData({ ...legacySeed, medicines: [] });
  await rejectsWith(addMedicine(client), 402, "subscription_required");
  expect((await client.day("2026-12-04")).remindersStopReason).toBe("never_subscribed");
});

test("returning users keep reminders and can take, undo and skip without subscribing", async ({
  client,
}) => {
  await client.importLegacyData(legacySeed);
  const today = await client.day("2026-12-04");
  expect(today.remindersStopAt).toBeNull();
  expect(today.remindersStopReason).toBeNull();
  expect((await client.widgetSnapshot()).subscriptionRequired).toBe(false);
  const [due] = today.groups.flatMap(({ doses }) => doses);
  const taken = await client.takeDoses({ doses: [due!] });
  expect(taken.doses[0]?.status).toBe("taken");
  const undone = await client.undoDoses({ doses: taken.doses });
  await client.skipDoses({ doses: undone.doses });
  expect((await client.history("2026-12-04")).doses).toContainEqual(
    expect.objectContaining({ id: due!.id, status: "skipped" }),
  );
});

test("paused medicines count toward two, archived ones free a place until restored", async ({
  client,
}) => {
  await client.importLegacyData(legacySeed);
  const [losartana, dipirona] = await client.listMedicines();
  await client.updateMedicine(losartana!.id, { version: losartana!.version, name: "Losar" });
  await rejectsWith(addMedicine(client), 402, "subscription_required");
  await client.archiveMedicine(dipirona!.id);
  const added = await addMedicine(client);
  await rejectsWith(client.restoreMedicine(dipirona!.id), 402, "subscription_required");
  await client.archiveMedicine(added.id);
  expect(await client.restoreMedicine(dipirona!.id)).toMatchObject({ status: "active" });
  await client.subscribe();
  await client.restoreMedicine(added.id);
  expect((await client.listMedicines()).filter(({ status }) => status !== "archived")).toHaveLength(
    3,
  );
});

test("starting a medicine with counted stock needs a subscription, even at zero", async ({
  client,
}) => {
  await client.importLegacyData({ ...legacySeed, medicines: [legacySeed.medicines[0]!] });
  await rejectsWith(addMedicine(client, 0), 402, "subscription_required");
  await rejectsWith(addMedicine(client, 30), 402, "subscription_required");
  expect(await client.listMedicines()).toHaveLength(1);
  await client.subscribe();
  expect(await addMedicine(client, 30)).toMatchObject({ stock: 30 });
});

test("a successful import does not unlock paid features", async ({ client }) => {
  await client.importLegacyData(legacySeed);
  const [losartana] = await client.listMedicines();
  await rejectsWith(
    client.reportPdf({ period: "week", language: "en" }),
    402,
    "subscription_required",
  );
  await rejectsWith(
    client.draftMedicines({ text: "Dipirona 500 mg" }, aiAllowed),
    402,
    "subscription_required",
  );
  await rejectsWith(
    client.recordStock(losartana!.id, { id: client.newId(), kind: "adjust", count: 5 }),
    402,
    "subscription_required",
  );
  await client.subscribe();
  expect(
    await client.recordStock(losartana!.id, { id: client.newId(), kind: "adjust", count: 5 }),
  ).toMatchObject({ stock: 5 });
});
