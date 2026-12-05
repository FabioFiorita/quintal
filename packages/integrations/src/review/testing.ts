import { expect, test } from "vitest";
import { createReviewPrompt, type ReviewStorage, type StoreReview } from "./review.ts";

export interface StoreReviewHarness {
  readonly review: StoreReview;
  requests(): number;
}

export function deviceStorage() {
  const values = new Map<string, string>();
  const storage: ReviewStorage = {
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => {
      values.set(key, value);
    },
  };
  return { storage, values };
}

export function onDay(day: number, hour = 9, minute = 0) {
  return new Date(2026, 0, 5 + day, hour, minute);
}

export function testStoreReview(
  create: (options: { available: boolean }) => StoreReviewHarness | Promise<StoreReviewHarness>,
) {
  test("says whether the store can show its review prompt here", async () => {
    expect(await (await create({ available: true })).review.isAvailable()).toBe(true);
    expect(await (await create({ available: false })).review.isAvailable()).toBe(false);
  });

  test("asks the store for a review each time it is told to", async () => {
    const harness = await create({ available: true });
    await harness.review.requestReview();
    await harness.review.requestReview();
    expect(harness.requests()).toBe(2);
  });

  test("the review prompt asks this store once the rule is met, and not again inside the cooldown", async () => {
    const harness = await create({ available: true });
    let today = onDay(0);
    const prompt = createReviewPrompt({
      review: harness.review,
      storage: deviceStorage().storage,
      rule: { minDistinctDays: 7 },
      now: () => today,
    });
    for (const day of [0, 0, 0, 0, 1, 2, 3, 4, 5, 6]) {
      today = onDay(day);
      await prompt.recordAction();
    }
    today = onDay(100);
    await prompt.recordAction();
    expect(harness.requests()).toBe(1);
  });

  test("the review prompt never asks a store that can't show it", async () => {
    const harness = await create({ available: false });
    let today = onDay(0);
    const prompt = createReviewPrompt({
      review: harness.review,
      storage: deviceStorage().storage,
      rule: { minDaysSinceFirstAction: 7 },
      now: () => today,
    });
    for (const day of [0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 8]) {
      today = onDay(day);
      await prompt.recordAction();
    }
    expect(harness.requests()).toBe(0);
  });
}
