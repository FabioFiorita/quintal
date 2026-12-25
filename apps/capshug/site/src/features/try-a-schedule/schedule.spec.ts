import { translator } from "@capshug/i18n";
import { describe, expect, it } from "vitest";
import { packState } from "../packs/pack.ts";
import { stockText } from "../packs/stock.ts";
import { dosesLeft, openDay, refill, take } from "./schedule.ts";

const t = translator("en");

function stock(day: ReturnType<typeof openDay>) {
  return stockText(t, "en", packState(day.medicine));
}

describe("trying a schedule on the home page", () => {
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
});
