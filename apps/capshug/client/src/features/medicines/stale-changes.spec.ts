import { expect } from "vitest";
import { rejectsWith } from "../account/adapters/testing.ts";
import { asNeeded, capshugTest as test, start } from "../../testing.ts";

test("a stale correction cannot replace newer stock", async ({ client, medicine }) => {
  const made = await client.createMedicine(
    medicine({ stock: 10, schedules: [asNeeded(client.newId())] }),
  );
  await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 9 });
  const stale = { id: client.newId(), kind: "adjust" as const, count: 12, expectedStock: 10 };
  await rejectsWith(client.recordStock(made.id, stale), 409, "medicine_changed");
  expect(await client.listMedicines()).toMatchObject([{ stock: 9 }]);
});

test("a stale limit cannot clear a new end date", async ({ client, medicine }) => {
  const made = await client.createMedicine(
    medicine({ stock: 10, schedules: [asNeeded(client.newId())] }),
  );
  const end = { courseEndsAt: "2026-12-11T03:00:00.000Z", courseEndsAtStock: null };
  await client.setCourseEnd(made.id, end);
  await rejectsWith(
    client.setCourseEnd(made.id, {
      courseEndsAt: null,
      courseEndsAtStock: 1,
      expected: { courseEndsAt: null, courseEndsAtStock: null },
    }),
    409,
    "medicine_changed",
  );
  expect(await client.listMedicines()).toMatchObject([end]);
});

test("a stale quantity cannot replace a newer refill but its price can still change", async ({
  client,
  medicine,
}) => {
  const made = await client.createMedicine(
    medicine({ stock: 10, schedules: [asNeeded(client.newId())] }),
  );
  const id = client.newId();
  await client.recordStock(made.id, { id, kind: "refill", quantity: 30 });
  await client.editRefill(id, { quantity: 20 });
  await rejectsWith(
    client.editRefill(id, { quantity: 35, expectedQuantity: 30 }),
    409,
    "medicine_changed",
  );
  await client.editRefill(id, { priceCents: 1234, currency: "BRL" });
  expect(await client.listMedicines()).toMatchObject([
    { stock: 30, lastPrice: { priceCents: 1234 } },
  ]);
});

test("a stale version answers dose_changed and records nothing; taking twice is fine", async ({
  client,
  medicine,
}) => {
  await client.createMedicine(medicine());
  const [dose] = (await client.day("2026-12-04")).groups.flatMap((group) => group.doses);
  await client.takeDoses({ doses: [{ id: dose!.id, version: 1 }], takenAt: start });
  await client.takeDoses({ doses: [{ id: dose!.id, version: 1 }], takenAt: start });
  await client.undoDoses({ doses: [{ id: dose!.id, version: 2 }] });
  await rejectsWith(
    client.takeDoses({ doses: [{ id: dose!.id, version: 1 }], takenAt: start }),
    409,
    "dose_changed",
  );
  expect((await client.day("2026-12-04")).groups.flatMap((group) => group.doses)).toMatchObject([
    { id: dose!.id, version: 3 },
  ]);
  await rejectsWith(
    client.skipDoses({ doses: [{ id: "00000000-0000-4000-8000-999999999999", version: 1 }] }),
    404,
    "dose_not_found",
  );
});
