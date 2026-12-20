import { expect } from "vitest";
import { daily, saoPaulo, type ClientTest } from "./client-testing.ts";
import { rejectsWith } from "./rejects-with.ts";

export function readingTests(test: ClientTest) {
  test("MPG-2: a medicine not linked to the catalog has no leaflet; a missing one is not found", async ({
    client,
    medicine,
  }) => {
    const made = await client.createMedicine(medicine());
    expect(await client.medicineInfo(made.id)).toEqual({
      activeIngredient: null,
      catalogCode: null,
      leafletUrl: null,
    });
    await rejectsWith(client.medicineInfo(client.newId()), 404, "medicine_not_found");
    await client.signOut();
    await rejectsWith(client.medicineInfo(made.id), 401, "not_signed_in");
  });

  test("MPG-1: a medicine's latest 7 doses and refills come newest first, archived ones included", async ({
    client,
    clock,
    medicine,
  }) => {
    const made = await client.createMedicine(
      medicine({
        name: "Losartana",
        stock: 30,
        schedules: [
          daily(client.newId(), [
            "08:00",
            "09:00",
            "10:00",
            "11:00",
            "12:00",
            "13:00",
            "14:00",
            "15:00",
            "16:00",
          ]),
        ],
      }),
    );
    const other = await client.createMedicine(medicine());
    expect(await client.medicineActivity(made.id)).toMatchObject({ doses: [], refills: [] });

    clock.now = "2026-12-04T19:30:00.000Z";
    const due = (time: string) =>
      client
        .history("2026-12-04")
        .then(({ doses }) => doses.find(({ localDue }) => localDue === `2026-12-04T${time}`)!);
    const fifteen = await due("15:00");
    const fourteen = await due("14:00");
    await client.takeDoses({ doses: [{ id: fifteen.id, version: fifteen.version }] });
    await client.skipDoses({ doses: [{ id: fourteen.id, version: fourteen.version }] });
    await client.takeAsNeeded(other.id, { id: client.newId(), amount: 1 });
    await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 50 });
    const refill = async (medicineId: string, occurredAt: string) => {
      const id = client.newId();
      await client.recordStock(medicineId, { id, kind: "refill", quantity: 30, occurredAt });
      return id;
    };
    await refill(other.id, "2026-12-04T15:00:00.000Z");
    const bought = [];
    for (const occurredAt of [
      "2026-12-01T12:00:00.000Z",
      "2026-12-02T12:00:00.000Z",
      "2026-12-03T09:00:00.000Z",
      "2026-12-03T09:00:00.000Z",
      "2026-12-04T12:00:00.000Z",
      "2026-12-04T13:00:00.000Z",
      "2026-12-04T14:00:00.000Z",
    ]) {
      bought.push(await refill(made.id, occurredAt));
    }
    await refill(made.id, "2026-11-20T12:00:00.000Z");

    const read = await client.medicineActivity(made.id);
    expect(read.doses.map(({ localDue, status }) => [localDue.slice(11), status])).toEqual([
      ["15:00", "taken"],
      ["14:00", "skipped"],
      ["13:00", "missed"],
      ["12:00", "missed"],
      ["11:00", "missed"],
      ["10:00", "missed"],
      ["09:00", "missed"],
    ]);
    expect(read.doses[0]).toMatchObject({ id: fifteen.id, takenAt: clock.now, version: 2 });
    expect(read.refills.map(({ id }) => id)).toEqual(bought.toReversed());
    expect(read.refills[0]).toEqual({
      id: bought.at(-1),
      medicineId: made.id,
      quantity: 30,
      priceCents: null,
      currency: null,
      occurredAt: "2026-12-04T14:00:00.000Z",
    });

    clock.now = "2026-12-05T11:30:00.000Z";
    await client.archiveMedicine(made.id);
    const archived = await client.medicineActivity(made.id);
    expect(archived.doses.map(({ localDue }) => localDue.slice(5))).toEqual([
      "12-04T16:00",
      "12-04T15:00",
      "12-04T14:00",
      "12-04T13:00",
      "12-04T12:00",
      "12-04T11:00",
      "12-04T10:00",
    ]);
    expect(archived.refills).toEqual(read.refills);
    expect((await client.medicineActivity(other.id)).doses).toMatchObject([
      { source: "as_needed", status: "taken" },
    ]);
    await rejectsWith(client.medicineActivity(client.newId()), 404, "medicine_not_found");
    await client.signOut();
    await rejectsWith(client.medicineActivity(made.id), 401, "not_signed_in");
  });

  test("a new account's day is empty with no time zone, and the first medicine sets it", async ({
    client,
    medicine,
  }) => {
    expect(await client.day("2026-12-04")).toEqual({
      date: "2026-12-04",
      timeZone: null,
      groups: [],
      missed: [],
      done: [],
      left: 0,
      remindersStopOn: null,
      remindersStopAt: null,
      remindersStopReason: null,
    });
    await client.createMedicine(medicine());
    expect(await client.day("2026-12-04")).toMatchObject({ timeZone: saoPaulo, left: 0 });
    await rejectsWith(client.day("4 Dec"), 400, "invalid_input");
  });

  test("SYS-1: the widget lists the doses through tomorrow earliest first, and one taken leaves it", async ({
    client,
    medicine,
  }) => {
    expect(await client.widgetSnapshot()).toEqual({
      timeZone: null,
      doses: [],
      medicines: [],
      subscriptionRequired: false,
    });
    await client.createMedicine(
      medicine({ schedules: [daily(client.newId(), ["08:00", "20:00"])] }),
    );
    const { timeZone, doses } = await client.widgetSnapshot();
    expect(timeZone).toBe(saoPaulo);
    expect(doses.map(({ name, localDue }) => [name, localDue])).toEqual([
      ["Dipirona", "2026-12-04T08:00"],
      ["Dipirona", "2026-12-04T20:00"],
      ["Dipirona", "2026-12-05T08:00"],
      ["Dipirona", "2026-12-05T20:00"],
    ]);
    const [next] = doses;
    if (!next) throw new Error("The widget listed no dose.");
    expect(next).toMatchObject({
      takeFrom: "2026-12-04T10:30:00.000Z",
      takeUntil: "2026-12-04T21:48:00.000Z",
    });
    await client.takeDoses({ doses: [{ id: next.id, version: next.version }] });
    expect((await client.widgetSnapshot()).doses.map(({ localDue }) => localDue)).toEqual([
      "2026-12-04T20:00",
      "2026-12-05T08:00",
      "2026-12-05T20:00",
    ]);
    await client.signOut();
    await rejectsWith(client.widgetSnapshot(), 401, "not_signed_in");
  });
}
