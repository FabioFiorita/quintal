import type { Today } from "@capshug/contracts";
import { expect } from "vitest";
import { asNeeded, capshugTest as test, daily } from "../../testing.ts";

const today = "2026-12-04";

const pending = (day: Today) => day.groups.flatMap(({ doses }) => doses);

test("switching to as needed clears the overdue morning dose", async ({
  client,
  clock,
  medicine,
}) => {
  const id = client.newId();
  const made = await client.createMedicine(medicine({ schedules: [daily(id, ["08:00"])] }));
  clock.now = "2026-12-04T13:00:00.000Z";
  await client.updateMedicine(made.id, { version: made.version, schedules: [asNeeded(id)] });
  expect(pending(await client.day(today))).toEqual([]);
});

test("switching to an interval plans only times from the edit onward", async ({
  client,
  clock,
  medicine,
}) => {
  const id = client.newId();
  const made = await client.createMedicine(medicine({ schedules: [daily(id, ["20:00"])] }));
  clock.now = "2026-12-04T18:00:00.000Z";
  await client.updateMedicine(made.id, {
    version: made.version,
    schedules: [
      {
        id,
        kind: "interval",
        startsOn: today,
        first: { time: "06:00", amount: 1 },
        everyHours: 6,
      },
    ],
  });
  const day = await client.day(today);
  expect(day.missed).toEqual([]);
  expect(day.groups.map((group) => group.time)).toEqual(["18:00"]);
});

test("a course's exclusive midnight is neither planned nor offered as next", async ({
  client,
  medicine,
}) => {
  const made = await client.createMedicine(
    medicine({
      schedules: [daily(client.newId(), ["00:00"])],
      courseEndsAt: "2026-12-05T03:00:00.000Z",
    }),
  );
  expect(made.nextDoseAt).toBeNull();
  expect(pending(await client.day("2026-12-05"))).toEqual([]);
});
