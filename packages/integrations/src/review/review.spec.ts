import { describe, expect, test } from "vitest";
import { createLocalStoreReview } from "./local.ts";
import {
  createReviewPrompt,
  reviewStorageKey,
  type ReviewRule,
  type StoreReview,
} from "./review.ts";
import { deviceStorage, onDay } from "./testing.ts";

const tastik: ReviewRule = { minDistinctDays: 7 };
const capshug: ReviewRule = { minDaysSinceFirstAction: 7 };

function phone(rule: ReviewRule, { available = true } = {}) {
  const local = createLocalStoreReview({ available });
  const device = deviceStorage();
  let today = onDay(0);
  const open = (review: StoreReview = local.review) =>
    createReviewPrompt({ review, storage: device.storage, rule, now: () => today });
  let prompt = open();
  return {
    ...local,
    ...device,
    restart(review?: StoreReview) {
      prompt = open(review);
    },
    async act(day: number, times = 1, hour = 9, minute = 0) {
      today = onDay(day, hour, minute);
      for (let count = 0; count < times; count += 1) await prompt.recordAction();
    },
    recordAction: () => prompt.recordAction(),
  };
}

describe("Tastik: 10 actions on 7 different days, at most once every 180 days", () => {
  test("10 actions on 6 different days don't ask", async () => {
    const tastikPhone = phone(tastik);
    await tastikPhone.act(0, 5);
    for (const day of [1, 2, 3, 4, 5]) await tastikPhone.act(day);
    expect(tastikPhone.requests()).toBe(0);
  });

  test("the first action on the 7th different day asks once there are 10", async () => {
    const tastikPhone = phone(tastik);
    await tastikPhone.act(0, 5);
    for (const day of [1, 2, 3, 4, 5]) await tastikPhone.act(day);
    await tastikPhone.act(9);
    expect(tastikPhone.requests()).toBe(1);
  });

  test("7 different days ask only at the 10th action", async () => {
    const tastikPhone = phone(tastik);
    for (const day of [0, 1, 2, 3, 4, 5, 6]) await tastikPhone.act(day);
    await tastikPhone.act(6, 2);
    expect(tastikPhone.requests()).toBe(0);
    await tastikPhone.act(6);
    expect(tastikPhone.requests()).toBe(1);
  });

  test("doesn't ask again for 180 days, then asks at the next action", async () => {
    const tastikPhone = phone(tastik);
    await tastikPhone.act(0, 4);
    for (const day of [1, 2, 3, 4, 5, 6]) await tastikPhone.act(day);
    expect(tastikPhone.requests()).toBe(1);
    await tastikPhone.act(7, 10);
    await tastikPhone.act(6 + 179, 3);
    expect(tastikPhone.requests()).toBe(1);
    await tastikPhone.act(6 + 180);
    expect(tastikPhone.requests()).toBe(2);
    await tastikPhone.act(6 + 181, 10);
    expect(tastikPhone.requests()).toBe(2);
  });

  test("days follow the phone's local calendar, so a minute either side of midnight is two days", async () => {
    const twoDays = phone({ minDistinctDays: 2, minActions: 2 });
    await twoDays.act(0, 1, 23, 58);
    await twoDays.act(0, 1, 23, 59);
    expect(twoDays.requests()).toBe(0);
    await twoDays.act(1, 1, 0, 1);
    expect(twoDays.requests()).toBe(1);
  });
});

describe("Capshug: 10 actions, at least 7 days after the first, at most once every 180 days", () => {
  test("10 actions from day 0 to day 6 don't ask", async () => {
    const capshugPhone = phone(capshug);
    for (const day of [0, 0, 1, 1, 2, 2, 3, 4, 5, 6]) await capshugPhone.act(day);
    expect(capshugPhone.requests()).toBe(0);
  });

  test("the first action 7 days after the first one asks once there are 10", async () => {
    const capshugPhone = phone(capshug);
    for (const day of [0, 0, 1, 1, 2, 2, 3, 4, 5, 6]) await capshugPhone.act(day);
    await capshugPhone.act(7);
    expect(capshugPhone.requests()).toBe(1);
  });

  test("counts days from the first action, not different days", async () => {
    const capshugPhone = phone(capshug);
    await capshugPhone.act(0, 10);
    await capshugPhone.act(6, 1, 23, 59);
    expect(capshugPhone.requests()).toBe(0);
    await capshugPhone.act(7, 1, 0, 1);
    expect(capshugPhone.requests()).toBe(1);
  });

  test("10 more actions the next day don't ask, and the next action after 180 days does", async () => {
    const capshugPhone = phone(capshug);
    await capshugPhone.act(0, 9);
    await capshugPhone.act(7);
    expect(capshugPhone.requests()).toBe(1);
    await capshugPhone.act(8, 10);
    await capshugPhone.act(7 + 179);
    expect(capshugPhone.requests()).toBe(1);
    await capshugPhone.act(7 + 180);
    expect(capshugPhone.requests()).toBe(2);
  });
});

describe("the store can't always show the prompt", () => {
  test("an unavailable store doesn't start the cooldown, so the next action once it is available asks", async () => {
    const tastikPhone = phone(tastik, { available: false });
    await tastikPhone.act(0, 4);
    for (const day of [1, 2, 3, 4, 5, 6]) await tastikPhone.act(day);
    expect(tastikPhone.requests()).toBe(0);
    tastikPhone.setAvailable(true);
    await tastikPhone.act(7);
    expect(tastikPhone.requests()).toBe(1);
  });

  test("a store that fails to ask doesn't fail the action or start the cooldown", async () => {
    const tastikPhone = phone(tastik);
    let failed = 0;
    tastikPhone.restart({
      isAvailable: async () => true,
      requestReview: async () => {
        failed += 1;
        throw new Error("The store review sheet didn't open");
      },
    });
    await tastikPhone.act(0, 4);
    for (const day of [1, 2, 3, 4, 5]) await tastikPhone.act(day);
    await expect(tastikPhone.recordAction()).resolves.toBeUndefined();
    expect(failed).toBe(0);
    await tastikPhone.act(6);
    expect(failed).toBe(1);
    tastikPhone.restart();
    await tastikPhone.act(7);
    expect(tastikPhone.requests()).toBe(1);
  });
});

describe("the phone remembers progress across restarts", () => {
  test("a restarted app keeps the days, the action count and the last prompt", async () => {
    const tastikPhone = phone(tastik);
    await tastikPhone.act(0, 3);
    for (const day of [1, 2, 3, 4, 5]) await tastikPhone.act(day);
    tastikPhone.restart();
    await tastikPhone.act(6);
    expect(tastikPhone.requests()).toBe(0);
    tastikPhone.restart();
    await tastikPhone.act(7);
    expect(tastikPhone.requests()).toBe(1);
    tastikPhone.restart();
    await tastikPhone.act(100);
    expect(tastikPhone.requests()).toBe(1);
    tastikPhone.restart();
    await tastikPhone.act(7 + 180);
    expect(tastikPhone.requests()).toBe(2);
  });

  test("unreadable saved progress starts over instead of failing the action", async () => {
    const tastikPhone = phone(tastik);
    tastikPhone.values.set(reviewStorageKey, "{not json");
    await expect(tastikPhone.recordAction()).resolves.toBeUndefined();
    tastikPhone.values.set(reviewStorageKey, JSON.stringify({ actions: "ten", days: [] }));
    await expect(tastikPhone.recordAction()).resolves.toBeUndefined();
    expect(JSON.parse(tastikPhone.values.get(reviewStorageKey) ?? "")).toEqual({
      actions: 1,
      days: ["2026-01-05"],
    });
  });

  test("two quick actions both count and ask at most once", async () => {
    const tastikPhone = phone(tastik);
    await tastikPhone.act(0, 2);
    for (const day of [1, 2, 3, 4, 5, 6]) await tastikPhone.act(day);
    await Promise.all([tastikPhone.recordAction(), tastikPhone.recordAction()]);
    expect(tastikPhone.requests()).toBe(1);
    await Promise.all([tastikPhone.recordAction(), tastikPhone.recordAction()]);
    expect(tastikPhone.requests()).toBe(1);
  });
});
