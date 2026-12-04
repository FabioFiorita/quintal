import { expect, test } from "vitest";
import { takenAtFor, wallTimeOf } from "./clock-time.ts";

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
