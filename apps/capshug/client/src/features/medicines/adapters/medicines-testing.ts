import { expect } from "vitest";
import { daily, start, type ClientTest } from "./client-testing.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";

export function medicineTests(test: ClientTest) {
  test("starts empty, then keeps the medicine as sent, with the form's unit and the defaults", async ({
    client,
    medicine,
  }) => {
    expect(await client.listMedicines()).toEqual([]);
    const input = medicine({ name: "  Dipirona \t 500 mg ", form: "liquid" });
    const made = await client.createMedicine(input);
    expect(made).toEqual({
      id: input.id,
      personId: expect.any(String),
      name: "Dipirona 500 mg",
      activeIngredient: null,
      strength: null,
      form: "liquid",
      unit: "ml",
      color: "blue",
      notes: "",
      status: "active",
      pause: null,
      alert: "notification",
      lowStockDays: 7,
      stock: null,
      boxSize: null,
      lastPrice: null,
      courseEndsAt: null,
      courseEndsAtStock: null,
      finished: false,
      nextDoseAt: null,
      catalogCode: null,
      createdVia: "manual",
      version: 1,
      schedules: [{ ...input.schedules[0], label: null, effectiveFrom: start }],
      createdAt: start,
      updatedAt: start,
    });
    expect(await client.listMedicines()).toEqual([made]);
  });

  test("sending the same create twice returns the medicine made first", async ({
    client,
    medicine,
  }) => {
    const input = medicine();
    const first = await client.createMedicine(input);
    expect(await client.createMedicine({ ...input, name: "Something else" })).toEqual(first);
    expect(await client.listMedicines()).toHaveLength(1);
  });

  test("ADD-8: an injection counts injections by default or insulin units when chosen, and keeps its unit through edits", async ({
    client,
    medicine,
  }) => {
    const counted = await client.createMedicine(medicine({ name: "Ozempic", form: "injection" }));
    expect(counted).toMatchObject({ form: "injection", unit: "count" });
    const insulin = await client.createMedicine(
      medicine({ name: "Lantus", form: "injection", unit: "iu" }),
    );
    expect(insulin).toMatchObject({ form: "injection", unit: "iu" });

    const renamed = await client.updateMedicine(insulin.id, {
      version: 1,
      name: "Lantus Solostar",
    });
    expect(renamed).toMatchObject({ name: "Lantus Solostar", unit: "iu" });
    const sameForm = await client.updateMedicine(insulin.id, { version: 2, form: "injection" });
    expect(sameForm).toMatchObject({ unit: "iu" });
    const toCount = await client.updateMedicine(insulin.id, { version: 3, unit: "count" });
    expect(toCount).toMatchObject({ form: "injection", unit: "count" });
    const toUnits = await client.updateMedicine(insulin.id, { version: 4, unit: "iu" });
    expect(toUnits).toMatchObject({ unit: "iu" });
    const toLiquid = await client.updateMedicine(insulin.id, { version: 5, form: "liquid" });
    expect(toLiquid).toMatchObject({ form: "liquid", unit: "ml" });
  });

  test("a changed time starts a new revision of the schedule; a new label keeps it", async ({
    client,
    clock,
    medicine,
  }) => {
    const series = client.newId();
    const made = await client.createMedicine(medicine({ schedules: [daily(series, ["08:00"])] }));
    clock.now = "2026-12-04T10:05:00.000Z";
    const relabeled = await client.updateMedicine(made.id, {
      version: made.version,
      schedules: [{ ...daily(series, ["08:00"]), label: "with breakfast" }],
    });
    expect(relabeled.schedules).toMatchObject([
      { id: series, label: "with breakfast", effectiveFrom: start },
    ]);
    clock.now = "2026-12-04T10:10:00.000Z";
    const moved = await client.updateMedicine(made.id, {
      version: relabeled.version,
      schedules: [daily(series, ["09:00"])],
    });
    expect(moved.schedules).toMatchObject([
      {
        id: series,
        times: [{ time: "09:00", amount: 1 }],
        label: null,
        effectiveFrom: clock.now,
      },
    ]);
  });

  test("a timed pause holds the medicine until it ends, and Resume ends any pause", async ({
    client,
    clock,
    medicine,
  }) => {
    const made = await client.createMedicine(medicine());
    await rejectsWith(client.pauseMedicine(made.id, { until: start }), 400, "pause_end_passed");
    const until = "2026-12-05T11:00:00.000Z";
    const paused = await client.pauseMedicine(made.id, { until });
    expect(paused).toMatchObject({
      status: "paused",
      pause: { startsAt: start, endsAt: until },
      version: 1,
    });
    clock.now = "2026-12-05T11:00:00.000Z";
    expect((await client.listMedicines())[0]).toMatchObject({ status: "active", pause: null });

    const again = await client.pauseMedicine(made.id, { until: null });
    expect(again).toMatchObject({ status: "paused", pause: { endsAt: null } });
    expect(await client.resumeMedicine(made.id)).toMatchObject({ status: "active", pause: null });
  });

  test("archive keeps the medicine and its schedules out of the way; restore brings it back", async ({
    client,
    clock,
    medicine,
  }) => {
    const made = await client.createMedicine(medicine());
    const archived = await client.archiveMedicine(made.id);
    expect(archived).toMatchObject({
      status: "archived",
      pause: null,
      schedules: made.schedules,
    });
    expect(await client.archiveMedicine(made.id)).toEqual(archived);
    await rejectsWith(client.pauseMedicine(made.id, { until: null }), 409, "medicine_archived");
    await rejectsWith(client.resumeMedicine(made.id), 409, "medicine_archived");
    clock.now = "2026-12-04T12:00:00.000Z";
    expect(await client.restoreMedicine(made.id)).toMatchObject({
      status: "active",
      pause: null,
      schedules: made.schedules,
    });
  });
}
