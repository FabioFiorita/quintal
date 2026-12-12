import { translator } from "@capshug/i18n";
import { describe, expect, it } from "vitest";
import { packState } from "../packs/pack.ts";
import { stockText } from "../packs/stock.ts";
import { dayTimes, dosesLeft, examples, openDay, refill, take } from "./schedule.ts";

const t = translator("en");

function stock(day: ReturnType<typeof openDay>) {
  return stockText(t, "en", packState(day.medicine));
}

describe("trying a schedule on the home page", () => {
  it("lays out a day of doses every 8 hours from the first one", () => {
    expect(dayTimes(examples.hours.schedule)).toEqual(["06:00", "14:00", "22:00"]);
  });

  it("starts the daily example with the morning dose taken and a week of stock left", () => {
    const day = openDay("daily");
    expect(day.taken).toEqual(["08:00", null]);
    expect(dosesLeft(day)).toBe(1);
    expect(stock(day)).toBe("Stock runs out in 7 days");
    expect(packState(day.medicine)).toMatchObject({ left: 14, popped: 6, low: false });
  });

  it("pops a bubble on Take, turns the pack amber under a week, and Refill adds a box", () => {
    const taken = take(openDay("daily"), 1, "15:12");
    expect(taken.taken).toEqual(["08:00", "15:12"]);
    expect(dosesLeft(taken)).toBe(0);
    expect(packState(taken.medicine)).toMatchObject({ left: 13, popped: 7, low: true });
    expect(stock(taken)).toBe("Stock runs out in 6 days");

    const refilled = refill(taken);
    expect(packState(refilled.medicine)).toMatchObject({
      left: 33,
      open: 13,
      popped: 7,
      extraBoxes: 1,
      low: false,
    });
    expect(stock(refilled)).toBe("Stock runs out in 16 days");
  });

  it("takes a dose only once", () => {
    const taken = take(openDay("daily"), 1, "15:12");
    expect(take(taken, 1, "15:13")).toBe(taken);
    expect(take(taken, 0, "15:13")).toBe(taken);
  });

  it("counts doses taken when needed, with no estimate until the pack runs out", () => {
    let day = openDay("as_needed");
    expect(day.times).toEqual([]);
    expect(stock(day)).toBe("10 left");
    day = take(day, null, "09:30");
    expect(day.taken).toEqual(["09:30"]);
    expect(stock(day)).toBe("9 left");
    for (let dose = 0; dose < 9; dose += 1) day = take(day, null, "10:00");
    expect(stock(day)).toBe("Out of stock");
    expect(packState(day.medicine).low).toBe(true);
    expect(take(day, null, "11:00")).toBe(day);
  });
});
