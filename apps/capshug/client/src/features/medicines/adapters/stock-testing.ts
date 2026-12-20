import { expect } from "vitest";
import { type ClientTest } from "./client-testing.ts";
import { rejectsWith } from "./rejects-with.ts";

export function stockTests(test: ClientTest) {
  test("a stale correction cannot replace newer stock", async ({ client, medicine }) => {
    const made = await client.createMedicine(medicine({ stock: 10 }));
    await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 9 });
    const stale = { id: client.newId(), kind: "adjust" as const, count: 12, expectedStock: 10 };
    await rejectsWith(client.recordStock(made.id, stale), 409, "medicine_changed");
    expect(await client.listMedicines()).toMatchObject([{ stock: 9 }]);
  });

  test("a stale limit cannot clear a new end date", async ({ client, medicine }) => {
    const made = await client.createMedicine(medicine({ stock: 10 }));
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
    const made = await client.createMedicine(medicine({ stock: 10 }));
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

  test("stock: none means not counting; a refill starts the count once per id; a correction sets it", async ({
    client,
    medicine,
  }) => {
    const made = await client.createMedicine(medicine());
    expect(made.stock).toBeNull();
    const refill = {
      id: client.newId(),
      kind: "refill" as const,
      quantity: 30,
      priceCents: 2490,
      currency: "BRL",
    };
    expect(await client.recordStock(made.id, refill)).toMatchObject({ stock: 30 });
    expect(await client.recordStock(made.id, refill)).toMatchObject({ stock: 30 });
    expect(
      await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 12 }),
    ).toMatchObject({ stock: 12 });
    await rejectsWith(
      client.recordStock(made.id, {
        id: client.newId(),
        kind: "refill",
        quantity: 5,
        priceCents: 100,
      }),
      400,
      "invalid_input",
    );
    const other = await client.createMedicine(medicine({ name: "Other" }));
    await rejectsWith(client.recordStock(other.id, refill), 409, "id_taken");
  });

  test("MED-1 and STK-4: the box size stays through refills and corrections, and the last price paid comes back", async ({
    client,
    medicine,
  }) => {
    const made = await client.createMedicine(medicine({ stock: 10 }));
    expect(made).toMatchObject({ stock: 10, boxSize: 10, lastPrice: null });
    const corrected = await client.recordStock(made.id, {
      id: client.newId(),
      kind: "adjust",
      count: 5,
    });
    expect(corrected).toMatchObject({ stock: 5, boxSize: 10 });
    const paid = await client.recordStock(made.id, {
      id: client.newId(),
      kind: "refill",
      quantity: 30,
      priceCents: 2490,
      currency: "BRL",
    });
    expect(paid).toMatchObject({
      stock: 35,
      boxSize: 10,
      lastPrice: { priceCents: 2490, currency: "BRL" },
    });
    const unpriced = await client.recordStock(made.id, {
      id: client.newId(),
      kind: "refill",
      quantity: 20,
    });
    expect(unpriced).toMatchObject({
      stock: 55,
      boxSize: 10,
      lastPrice: { priceCents: 2490, currency: "BRL" },
    });
    const uncounted = await client.createMedicine(medicine({ name: "Uncounted" }));
    expect(uncounted).toMatchObject({ stock: null, boxSize: null, lastPrice: null });
    const opened = await client.createMedicine(
      medicine({ name: "Opened", stock: 14, boxSize: 30 }),
    );
    expect(opened).toMatchObject({ stock: 14, boxSize: 30 });
    const resized = await client.updateMedicine(opened.id, {
      version: opened.version,
      boxSize: 20,
    });
    expect(resized).toMatchObject({ stock: 14, boxSize: 20 });
    const started = await client.recordStock(uncounted.id, {
      id: client.newId(),
      kind: "refill",
      quantity: 30,
    });
    expect(started).toMatchObject({ stock: 30, boxSize: 30 });
  });

  test("a treatment end on a date or at a stock amount finishes the medicine", async ({
    client,
    clock,
    medicine,
  }) => {
    const counted = await client.createMedicine(medicine({ stock: 10 }));
    expect(counted.stock).toBe(10);
    const atStock = await client.setCourseEnd(counted.id, {
      courseEndsAt: null,
      courseEndsAtStock: 10,
    });
    expect(atStock).toMatchObject({ courseEndsAtStock: 10, finished: true });
    const uncounted = await client.createMedicine(medicine({ name: "Uncounted" }));
    await rejectsWith(
      client.setCourseEnd(uncounted.id, { courseEndsAt: null, courseEndsAtStock: 0 }),
      400,
      "course_end_needs_stock",
    );
    const ending = "2026-12-04T15:00:00.000Z";
    expect(
      await client.setCourseEnd(uncounted.id, { courseEndsAt: ending, courseEndsAtStock: null }),
    ).toMatchObject({ courseEndsAt: ending, finished: false });
    clock.now = ending;
    expect((await client.listMedicines()).find(({ id }) => id === uncounted.id)).toMatchObject({
      finished: true,
    });
  });
}
