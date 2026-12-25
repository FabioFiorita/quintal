import { type ReviewStorage, type StoreReview } from "./review.ts";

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
