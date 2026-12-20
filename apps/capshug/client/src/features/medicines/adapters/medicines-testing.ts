import { expect } from "vitest";
import { asNeeded, daily, start, type ClientTest } from "./client-testing.ts";
import { rejectsWith } from "./rejects-with.ts";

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

  test("a schedule's times come back in order, with no weekdays or cycle", async ({
    client,
    medicine,
  }) => {
    const series = client.newId();
    const made = await client.createMedicine(
      medicine({ schedules: [daily(series, ["20:00", "08:00"])] }),
    );
    expect(made.schedules).toEqual([
      {
        ...daily(series, ["08:00", "20:00"]),
        weekdays: null,
        cycle: null,
        label: null,
        effectiveFrom: start,
      },
    ]);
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

  test("refuses a schedule no one can follow with its own code", async ({ client, medicine }) => {
    const weekdaysDaily = { ...daily(client.newId(), ["08:00"]), weekdays: [1, 3] };
    await rejectsWith(
      client.createMedicine(medicine({ schedules: [weekdaysDaily] })),
      400,
      "schedule_weekdays_need_weeks",
    );
    const repeated = client.newId();
    await rejectsWith(
      client.createMedicine(medicine({ schedules: [asNeeded(repeated), asNeeded(repeated)] })),
      400,
      "schedule_ids_repeat",
    );
    await rejectsWith(
      client.createMedicine(medicine({ schedules: [daily(client.newId(), ["08:00", "08:00"])] })),
      400,
      "schedule_times_repeat",
    );
    await rejectsWith(client.createMedicine(medicine({ name: "  " })), 400, "invalid_input");
    expect(await client.listMedicines()).toEqual([]);
  });

  test("a treatment end needs counted stock, and no schedule may start after it", async ({
    client,
    medicine,
  }) => {
    await rejectsWith(
      client.createMedicine(medicine({ courseEndsAtStock: 0 })),
      400,
      "course_end_needs_stock",
    );
    await rejectsWith(
      client.createMedicine(
        medicine({
          courseEndsAt: "2026-12-05T02:00:00.000Z",
          schedules: [
            asNeeded(client.newId()),
            { ...asNeeded(client.newId()), startsOn: "2026-12-05" },
          ],
        }),
      ),
      400,
      "schedule_starts_after_course_end",
    );
  });

  test("an edit on the version it saw changes the medicine; a stale one answers medicine_changed", async ({
    client,
    clock,
    medicine,
  }) => {
    const made = await client.createMedicine(medicine());
    clock.now = "2026-12-04T10:05:00.000Z";
    const edited = await client.updateMedicine(made.id, {
      version: made.version,
      name: "Dipirona sódica",
      form: "drops",
      strength: "500 mg/mL",
    });
    expect(edited).toMatchObject({
      name: "Dipirona sódica",
      form: "drops",
      unit: "drop",
      strength: "500 mg/mL",
      version: 2,
      updatedAt: clock.now,
      createdAt: start,
    });
    await rejectsWith(
      client.updateMedicine(made.id, { version: made.version, name: "Lost" }),
      409,
      "medicine_changed",
    );
    expect(await client.listMedicines()).toEqual([edited]);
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

  test("ADD-8: a unit the form doesn't allow is invalid input, and nothing changes", async ({
    client,
    medicine,
  }) => {
    await rejectsWith(
      client.createMedicine(medicine({ form: "pill", unit: "iu" })),
      400,
      "invalid_input",
    );
    const injection = await client.createMedicine(medicine({ form: "injection" }));
    await rejectsWith(
      client.updateMedicine(injection.id, { version: 1, form: "pill", unit: "iu" }),
      400,
      "invalid_input",
    );
    await rejectsWith(
      client.updateMedicine(injection.id, { version: 1, unit: "ml" }),
      400,
      "invalid_input",
    );
    expect(await client.listMedicines()).toEqual([injection]);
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

  test("delete removes the medicine for good; a missing one is not found", async ({
    client,
    medicine,
  }) => {
    const made = await client.createMedicine(medicine());
    await client.deleteMedicine(made.id);
    expect(await client.listMedicines()).toEqual([]);
    const missing = "00000000-0000-4000-8000-999999999999";
    await rejectsWith(client.deleteMedicine(made.id), 404, "medicine_not_found");
    await rejectsWith(
      client.updateMedicine(missing, { version: 1, name: "X" }),
      404,
      "medicine_not_found",
    );
    await rejectsWith(client.archiveMedicine(missing), 404, "medicine_not_found");
  });
}
