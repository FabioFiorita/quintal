import { expect, test } from "vitest";
import { instantAt, takenAtFor, wallMomentOf, wallTimeOf } from "./clock-time.ts";

const saoPaulo = { localDue: "2026-12-04T08:00", dueAt: "2026-12-04T11:00:00.000Z" };

test("TOD-3: a typed time is on the missed dose's day, on the person's clock, and not after now", () => {
  const now = "2026-12-04T12:10:00.000Z";
  expect(takenAtFor("08:40", saoPaulo, now)).toBe("2026-12-04T11:40:00.000Z");
  expect(takenAtFor("09:10", saoPaulo, now)).toBe("2026-12-04T12:10:00.000Z");
  expect(takenAtFor("07:00", saoPaulo, now)).toBe("2026-12-04T10:00:00.000Z");
  expect(takenAtFor("09:11", saoPaulo, now)).toBeNull();
  expect(takenAtFor("23:00", saoPaulo, now)).toBeNull();
});

test("a moment reads on the person's clock, not the phone's", () => {
  expect(wallTimeOf("2026-12-04T11:40:00.000Z", saoPaulo)).toBe("08:40");
  expect(wallTimeOf("2026-12-05T02:05:00.000Z", saoPaulo)).toBe("23:05");
});

test("HIS-2: a day and time on the person's clock reach the next day after midnight and read back", () => {
  expect(instantAt("2026-12-05", "00:30", saoPaulo)).toBe("2026-12-05T03:30:00.000Z");
  expect(wallMomentOf("2026-12-05T03:30:00.000Z", saoPaulo)).toBe("2026-12-05T00:30");
});

test("after midnight, choose today's elapsed times and yesterday's late evening", () => {
  const due = { localDue: "2026-06-01T23:45", dueAt: "2026-06-02T02:45:00.000Z" };
  const now = "2026-06-02T03:10:00.000Z";
  expect(takenAtFor("00:10", due, now)).toBe(now);
  expect(takenAtFor("23:55", due, now)).toBe("2026-06-02T02:55:00.000Z");
});

test("Took it uses the offset at the chosen time after the spring clock change", () => {
  const due = { localDue: "2026-03-08T01:45", dueAt: "2026-03-08T06:45:00.000Z" };
  const now = "2026-03-08T07:10:00.000Z";
  expect(wallTimeOf(now, due, "America/New_York")).toBe("03:10");
  expect(takenAtFor("03:05", due, now, "America/New_York")).toBe("2026-03-08T07:05:00.000Z");
});

test("the default during the repeated fall hour uses the current minute", () => {
  const due = { localDue: "2026-11-01T00:45", dueAt: "2026-11-01T04:45:00.000Z" };
  expect(takenAtFor("01:10", due, "2026-11-01T06:10:37.000Z", "America/New_York")).toBe(
    "2026-11-01T06:10:00.000Z",
  );
});
